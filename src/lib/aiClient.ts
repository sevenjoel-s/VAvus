import { getAuthHeaders, auth } from './firebase';
import { logUsage } from './firestoreService';

async function postJson<T>(url: string, body: Record<string, unknown>, feature: string): Promise<T> {
  const headers = await getAuthHeaders();
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  const uid = auth.currentUser?.uid;
  if (!res.ok) {
    if (uid) {
      logUsage({
        uid,
        feature,
        provider: 'Google Gemini AI',
        model: 'gemini-4-hydrogen',
        tokensEstimate: 0,
        status: 'error',
        errorMessage: data.error || res.statusText,
        latencyMs: 0,
      });
    }
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  if (uid) {
    logUsage({
      uid,
      feature,
      provider: data.provider || 'Google Gemini AI',
      model: data.model || 'gemini-4-hydrogen',
      tokensEstimate: Number(data.tokensEstimate || 0),
      status: 'success',
      latencyMs: Number(data.latencyMs || 0),
    });
  }
  return data as T;
}

export interface TranslateResponse {
  detectedLang: string;
  translatedText: string;
  alternatives: string[];
  pronunciation?: string;
  notes?: string;
  latencyMs: number;
  tokensEstimate: number;
}

export function translateWithAI(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
  style?: 'neutral' | 'formal' | 'informal';
}) {
  return postJson<TranslateResponse>('/api/ai/translate', params, 'translate');
}

export interface DictionaryResponse {
  word: string;
  language: string;
  targetLanguage: string;
  phonetic: string;
  partOfSpeech: string;
  definition: string;
  translation: string;
  synonyms: string[];
  antonyms: string[];
  examples: string[];
  grammarNotes: string;
  relatedWords: string[];
}

export function lookupDictionaryAI(params: {
  word: string;
  sourceLang: string;
  targetLang: string;
}) {
  return postJson<DictionaryResponse>('/api/ai/dictionary', params, 'dictionary');
}

export interface WritingResponse {
  improvedText: string;
  outline: string[];
  suggestedTitles: string[];
  mistakesExplained: { original: string; correction: string; reason: string }[];
  stepByStepSuggestions: string[];
}

export function assistWritingAI(params: {
  text: string;
  language: string;
  style: string;
  action: string;
  topic?: string;
}) {
  return postJson<WritingResponse>('/api/ai/write', params, 'writing');
}

export interface QuickReplyResult {
  replies: { title: string; replyText: string; translatedReply: string }[];
}

export function generateQuickRepliesAI(params: {
  category: string;
  language: string;
  targetLanguage: string;
  tone: string;
  purpose: string;
  context?: string;
}) {
  return postJson<QuickReplyResult>('/api/ai/quick-replies', params, 'quick_replies');
}

export function explainVocabularyAI(params: {
  term: string;
  contextSentence: string;
  language: string;
  targetLanguage: string;
}) {
  return postJson<{ explanation: string; translation: string; examples: string[] }>(
    '/api/ai/reader-explain',
    params,
    'reader_explain'
  );
}

export function ocrTranslateAI(params: {
  base64Data: string;
  mimeType: string;
  targetLang: string;
  sourceLang?: string;
}) {
  return postJson<{ detectedLang: string; extractedText: string; translatedText: string }>(
    '/api/ai/ocr',
    params,
    'ocr_translate'
  );
}

export function transcribeAudioAI(params: {
  base64Audio: string;
  mimeType: string;
  languageHint?: string;
}) {
  return postJson<{ transcript: string; detectedLang: string }>(
    '/api/ai/transcribe',
    params,
    'transcribe'
  );
}

export function synthesizeSpeechAI(params: {
  text: string;
  voiceGender: 'female' | 'male';
  style?: string;
}) {
  return postJson<{ audioBase64: string; mimeType: string }>('/api/ai/tts', params, 'tts');
}

export function extractDocumentServer(params: {
  fileName: string;
  mimeType: string;
  base64Data: string;
}) {
  return postJson<{ extractedText: string; detectedLang: string }>(
    '/api/documents/extract',
    params,
    'document_extract'
  );
}

export function translateDocumentAI(params: {
  text: string;
  sourceLang: string;
  targetLang: string;
}) {
  return postJson<{ translatedText: string; detectedLang: string }>(
    '/api/ai/translate-document',
    params,
    'document_translate'
  );
}

export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result || '');
      const idx = result.indexOf(',');
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}
