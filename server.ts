import express, { type NextFunction, type Request, type Response } from 'express';
import dotenv from 'dotenv';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import mammoth from 'mammoth';
import { Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { getAIProvider } from './server/aiProvider.ts';

dotenv.config();

const firebaseConfigPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
const firebaseConfig = fs.existsSync(firebaseConfigPath)
  ? JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'))
  : { projectId: '' };

const FIREBASE_PROJECT_ID = firebaseConfig.projectId as string;
const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

interface AuthenticatedRequest extends Request {
  user?: {
    uid: string;
    email?: string;
    emailVerified?: boolean;
  };
}

// Per-user sliding window rate limiter (60 AI requests / minute)
const rateBucket = new Map<string, number[]>();
function checkRateLimit(uid: string, limit = 60, windowMs = 60_000): boolean {
  const now = Date.now();
  const stamps = (rateBucket.get(uid) || []).filter((t) => now - t < windowMs);
  if (stamps.length >= limit) {
    rateBucket.set(uid, stamps);
    return false;
  }
  stamps.push(now);
  rateBucket.set(uid, stamps);
  return true;
}

async function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please sign in to VAvus.' });
    }
    if (!FIREBASE_PROJECT_ID) {
      return res.status(500).json({ error: 'Firebase project configuration missing on server.' });
    }
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`,
      audience: FIREBASE_PROJECT_ID,
    });
    const uid = typeof payload.sub === 'string' ? payload.sub : '';
    if (!uid) {
      return res.status(401).json({ error: 'Invalid authentication token.' });
    }
    req.user = {
      uid,
      email: typeof payload.email === 'string' ? payload.email : undefined,
      emailVerified: Boolean(payload.email_verified),
    };
    if (!checkRateLimit(uid)) {
      return res.status(429).json({ error: 'Rate limit exceeded. Please wait a moment and try again.' });
    }
    return next();
  } catch (err) {
    return res.status(401).json({
      error: err instanceof Error ? `Authentication verification failed: ${err.message}` : 'Unauthorized',
    });
  }
}

function stripRtf(rtf: string): string {
  return rtf
    .replace(/\\par[d]?/g, '\n')
    .replace(/\{\*?\\[^{}]+}|[{}]|\\\n?[A-Za-z]+\n?(?:-?\d+)?[ ]?/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

function handleApiError(res: Response, err: unknown) {
  const msg = err instanceof Error ? err.message : 'Unexpected server error';
  if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED') || msg.includes('GEMINI_API_KEY')) {
    return res.status(503).json({
      error: 'Gemini API key is missing or invalid. Configure GEMINI_API_KEY in Settings -> Secrets.',
    });
  }
  if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429')) {
    return res.status(429).json({
      error: 'AI provider quota limit reached. Please retry shortly.',
    });
  }
  return res.status(500).json({ error: msg });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      provider: 'Google Gemini AI',
      aiConfigured: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'),
      paymentsConfigured: Boolean(process.env.STRIPE_SECRET_KEY),
    });
  });

  app.post('/api/ai/translate', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { text, sourceLang = 'auto', targetLang, style = 'neutral', provider = 'gemini' } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim() || text.length > 10000) {
        return res.status(400).json({ error: 'Text must be between 1 and 10,000 characters.' });
      }
      if (typeof targetLang !== 'string' || !targetLang) {
        return res.status(400).json({ error: 'Target language is required.' });
      }
      const ai = getAIProvider(provider);
      const started = Date.now();
      const result = await ai.translateText({
        text: text.trim(),
        sourceLang,
        targetLang,
        style: ['neutral', 'formal', 'informal'].includes(style) ? style : 'neutral',
      });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/dictionary', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { word, sourceLang = 'auto', targetLang = 'English', provider = 'gemini' } = req.body ?? {};
      if (typeof word !== 'string' || !word.trim() || word.length > 150) {
        return res.status(400).json({ error: 'Word must be between 1 and 150 characters.' });
      }
      const ai = getAIProvider(provider);
      const started = Date.now();
      const result = await ai.dictionaryLookup({ word: word.trim(), sourceLang, targetLang });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/write', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { text = '', language = 'English', style = 'Professional', action = 'Improve clarity', topic = '', provider = 'gemini' } = req.body ?? {};
      if (typeof text !== 'string' || text.length > 50000) {
        return res.status(400).json({ error: 'Text exceeds maximum 50,000 character limit.' });
      }
      if (!text.trim() && !String(topic).trim()) {
        return res.status(400).json({ error: 'Please provide text or a writing topic.' });
      }
      const ai = getAIProvider(provider);
      const started = Date.now();
      const result = await ai.assistWriting({ text, language, style, action, topic });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/quick-replies', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { category = 'Greetings', language = 'English', targetLanguage = 'Amharic', tone = 'Warm & Professional', purpose = '', context = '' } = req.body ?? {};
      if (typeof purpose !== 'string' || !purpose.trim()) {
        return res.status(400).json({ error: 'Purpose is required to generate quick replies.' });
      }
      const ai = getAIProvider('gemini');
      const started = Date.now();
      const result = await ai.generateQuickReplies({ category, language, targetLanguage, tone, purpose, context });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/reader-explain', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { term, contextSentence = '', language = 'English', targetLanguage = 'English' } = req.body ?? {};
      if (typeof term !== 'string' || !term.trim()) {
        return res.status(400).json({ error: 'Term is required.' });
      }
      const ai = getAIProvider('gemini');
      const started = Date.now();
      const result = await ai.explainVocabulary({ term: term.trim(), contextSentence, language, targetLanguage });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/ocr', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { base64Data, mimeType, targetLang = 'English', sourceLang = 'auto' } = req.body ?? {};
      const allowedImages = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];
      if (typeof base64Data !== 'string' || !base64Data || !allowedImages.includes(mimeType)) {
        return res.status(400).json({ error: 'Valid PNG, JPEG, WEBP, or GIF image data is required.' });
      }
      const ai = getAIProvider('gemini');
      const started = Date.now();
      const result = await ai.ocrAndTranslate({ base64Data, mimeType, targetLang, sourceLang });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/transcribe', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { base64Audio, mimeType = 'audio/webm', languageHint = 'auto' } = req.body ?? {};
      const allowedAudio = ['audio/webm', 'audio/mp3', 'audio/mpeg', 'audio/wav', 'audio/ogg', 'audio/mp4', 'audio/x-m4a'];
      const cleanMime = String(mimeType).split(';')[0].trim();
      if (typeof base64Audio !== 'string' || !base64Audio || !allowedAudio.includes(cleanMime)) {
        return res.status(400).json({ error: 'Valid audio payload (webm, mp3, wav, ogg, mp4) is required.' });
      }
      const ai = getAIProvider('gemini');
      const started = Date.now();
      const result = await ai.transcribeAudio({ base64Audio, mimeType: cleanMime, languageHint });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-3.5-transcribe' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/tts', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { text, voiceGender = 'female', style } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim()) {
        return res.status(400).json({ error: 'Text is required for speech synthesis.' });
      }
      const ai = getAIProvider('gemini');
      const started = Date.now();
      const result = await ai.synthesizeSpeech({
        text: text.trim(),
        voiceGender: voiceGender === 'male' ? 'male' : 'female',
        style,
      });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-3.8-flash-lite-tts' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/documents/extract', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { fileName, mimeType, base64Data } = req.body ?? {};
      if (typeof fileName !== 'string' || typeof base64Data !== 'string' || !base64Data) {
        return res.status(400).json({ error: 'Valid fileName and base64Data are required.' });
      }
      const buffer = Buffer.from(base64Data, 'base64');
      if (buffer.byteLength > 15 * 1024 * 1024) {
        return res.status(400).json({ error: 'File exceeds maximum 15 MB upload limit.' });
      }
      const ext = path.extname(fileName).toLowerCase();
      const started = Date.now();

      if (ext === '.txt' || mimeType === 'text/plain') {
        const extractedText = buffer.toString('utf8').slice(0, 100000);
        return res.json({ extractedText, detectedLang: 'auto', latencyMs: Date.now() - started, tokensEstimate: 0 });
      }
      if (ext === '.rtf' || mimeType === 'application/rtf' || mimeType === 'text/rtf') {
        const extractedText = stripRtf(buffer.toString('utf8')).slice(0, 100000);
        return res.json({ extractedText, detectedLang: 'auto', latencyMs: Date.now() - started, tokensEstimate: 0 });
      }
      if (ext === '.docx' || mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        const result = await mammoth.extractRawText({ buffer });
        return res.json({ extractedText: result.value.slice(0, 100000), detectedLang: 'auto', latencyMs: Date.now() - started, tokensEstimate: 0 });
      }
      if (ext === '.pdf' || mimeType === 'application/pdf' || ['image/png', 'image/jpeg', 'image/webp'].includes(mimeType)) {
        const ai = getAIProvider('gemini');
        const effectiveMime = ext === '.pdf' ? 'application/pdf' : mimeType;
        const result = await ai.extractAndStructureDocument({ base64Data, mimeType: effectiveMime, fileName });
        return res.json({ ...result, latencyMs: Date.now() - started, model: 'gemini-4-hydrogen' });
      }
      if (ext === '.doc' || mimeType === 'application/msword') {
        // Legacy binary .doc fallback: extract readable text runs cleanly or prompt DOCX/PDF
        const rawText = buffer.toString('latin1').replace(/[^\x20-\x7E\n\r\t]/g, ' ').replace(/\s{3,}/g, '\n').trim();
        return res.json({
          extractedText: rawText.slice(0, 100000) || 'Legacy binary .doc content could not be parsed cleanly. Please save as .docx or .pdf.',
          detectedLang: 'auto',
          latencyMs: Date.now() - started,
          tokensEstimate: 0,
        });
      }

      return res.status(400).json({ error: `Unsupported document type (${ext || mimeType}). Supported: PDF, DOCX, DOC, TXT, RTF, PNG, JPEG, WEBP.` });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/ai/translate-document', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { text, sourceLang = 'auto', targetLang } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim() || text.length > 100000) {
        return res.status(400).json({ error: 'Document text must be between 1 and 100,000 characters.' });
      }
      if (typeof targetLang !== 'string' || !targetLang) {
        return res.status(400).json({ error: 'Target language is required.' });
      }
      const ai = getAIProvider('gemini');
      const started = Date.now();
      const result = await ai.translateDocument({ text, sourceLang, targetLang });
      res.json({ ...result, latencyMs: Date.now() - started, provider: ai.name, model: 'gemini-4-hydrogen' });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.post('/api/export/docx', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const { title = 'VAvus Export', content = '' } = req.body ?? {};
      if (typeof content !== 'string' || !content.trim()) {
        return res.status(400).json({ error: 'Content is required for DOCX export.' });
      }
      const lines = content.split(/\r?\n/);
      const paragraphs: Paragraph[] = [
        new Paragraph({
          text: String(title).slice(0, 180),
          heading: HeadingLevel.HEADING_1,
        }),
      ];
      for (const line of lines) {
        if (line.startsWith('## ')) {
          paragraphs.push(new Paragraph({ text: line.slice(3), heading: HeadingLevel.HEADING_2 }));
        } else if (line.startsWith('# ')) {
          paragraphs.push(new Paragraph({ text: line.slice(2), heading: HeadingLevel.HEADING_1 }));
        } else {
          paragraphs.push(new Paragraph({ children: [new TextRun({ text: line })] }));
        }
      }
      const doc = new Document({ sections: [{ children: paragraphs }] });
      const buffer = await Packer.toBuffer(doc);
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
      res.setHeader('Content-Disposition', `attachment; filename="vavus-export.docx"`);
      res.send(buffer);
    } catch (err) {
      handleApiError(res, err);
    }
  });

  app.get('/api/payments/status', requireAuth, (_req, res) => {
    res.json({
      configured: Boolean(process.env.STRIPE_SECRET_KEY),
      provider: 'Stripe',
    });
  });

  app.post('/api/payments/create-checkout', requireAuth, async (req: AuthenticatedRequest, res) => {
    try {
      const stripeKey = process.env.STRIPE_SECRET_KEY;
      if (!stripeKey) {
        return res.status(503).json({
          configured: false,
          error: 'Stripe payment credentials (STRIPE_SECRET_KEY) are not configured on the backend. Subscriptions cannot be charged until verified payment credentials are added.',
        });
      }
      const { plan = 'premium_monthly', priceUsd = 12 } = req.body ?? {};
      const origin = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const bodyParams = new URLSearchParams({
        mode: 'subscription',
        success_url: `${origin}/?payment=verify&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/?payment=canceled`,
        'line_items[0][price_data][currency]': 'usd',
        'line_items[0][price_data][product_data][name]': plan === 'premium_yearly' ? 'VAvus Premium Yearly' : 'VAvus Premium Monthly',
        'line_items[0][price_data][recurring][interval]': plan === 'premium_yearly' ? 'year' : 'month',
        'line_items[0][price_data][unit_amount]': String(Math.round(Number(priceUsd) * 100)),
        'line_items[0][quantity]': '1',
        'metadata[uid]': req.user?.uid || '',
        'metadata[plan]': plan,
      });

      const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${stripeKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: bodyParams.toString(),
      });
      const data = await stripeRes.json();
      if (!stripeRes.ok) {
        return res.status(stripeRes.status).json({ error: data.error?.message || 'Stripe checkout initialization failed.' });
      }
      res.json({ checkoutUrl: data.url, sessionId: data.id });
    } catch (err) {
      handleApiError(res, err);
    }
  });

  // Vite dev middleware or static dist serving
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VAvus server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
