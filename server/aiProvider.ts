import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

export interface TranslationResult {
  detectedLang: string;
  translatedText: string;
  alternatives: string[];
  pronunciation?: string;
  notes?: string;
  tokensEstimate: number;
}

export interface DictionaryLookupResult {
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
  tokensEstimate: number;
}

export interface WritingAssistResult {
  improvedText: string;
  outline: string[];
  suggestedTitles: string[];
  mistakesExplained: { original: string; correction: string; reason: string }[];
  stepByStepSuggestions: string[];
  tokensEstimate: number;
}

export interface QuickReplyItem {
  title: string;
  replyText: string;
  translatedReply: string;
}

export interface OcrResult {
  detectedLang: string;
  extractedText: string;
  translatedText: string;
  tokensEstimate: number;
}

export interface IAIProvider {
  readonly name: string;
  translateText(params: {
    text: string;
    sourceLang: string;
    targetLang: string;
    style: 'neutral' | 'formal' | 'informal';
  }): Promise<TranslationResult>;
  dictionaryLookup(params: {
    word: string;
    sourceLang: string;
    targetLang: string;
  }): Promise<DictionaryLookupResult>;
  assistWriting(params: {
    text: string;
    language: string;
    style: string;
    action: string;
    topic?: string;
  }): Promise<WritingAssistResult>;
  generateQuickReplies(params: {
    category: string;
    language: string;
    targetLanguage: string;
    tone: string;
    purpose: string;
    context?: string;
  }): Promise<{ replies: QuickReplyItem[]; tokensEstimate: number }>;
  explainVocabulary(params: {
    term: string;
    contextSentence: string;
    language: string;
    targetLanguage: string;
  }): Promise<{ explanation: string; translation: string; examples: string[]; tokensEstimate: number }>;
  ocrAndTranslate(params: {
    base64Data: string;
    mimeType: string;
    targetLang: string;
    sourceLang?: string;
  }): Promise<OcrResult>;
  transcribeAudio(params: {
    base64Audio: string;
    mimeType: string;
    languageHint?: string;
  }): Promise<{ transcript: string; detectedLang: string; tokensEstimate: number }>;
  synthesizeSpeech(params: {
    text: string;
    voiceGender: 'female' | 'male';
    style?: string;
  }): Promise<{ audioBase64: string; mimeType: string }>;
  extractAndStructureDocument(params: {
    base64Data: string;
    mimeType: string;
    fileName: string;
  }): Promise<{ extractedText: string; detectedLang: string; tokensEstimate: number }>;
  translateDocument(params: {
    text: string;
    sourceLang: string;
    targetLang: string;
  }): Promise<{ translatedText: string; detectedLang: string; tokensEstimate: number }>;
}

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const msg = err instanceof Error ? err.message : String(err);
      const isTransient = msg.includes('429') || msg.includes('503') || msg.includes('UNAVAILABLE');
      if (!isTransient || attempt === maxAttempts) {
        throw err;
      }
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
  throw lastError;
}

export class GeminiAIProvider implements IAIProvider {
  readonly name = 'Google Gemini AI';

  async translateText(params: {
    text: string;
    sourceLang: string;
    targetLang: string;
    style: 'neutral' | 'formal' | 'informal';
  }): Promise<TranslationResult> {
    const ai = getClient();
    const prompt = `Translate the following text accurately.
Source language: ${params.sourceLang === 'auto' ? 'Auto-detect' : params.sourceLang}
Target language: ${params.targetLang}
Style/Register: ${params.style}
Text:
"""
${params.text}
"""
Return JSON with:
- detectedLang: ISO 639-1 or language name detected for the source text
- translatedText: the primary natural translation in ${params.targetLang}
- alternatives: up to 3 natural alternative translations in ${params.targetLang}
- pronunciation: phonetic/latin transliteration of the translatedText when helpful (especially for Amharic, Tigrinya, Arabic, Chinese, Japanese, Korean, Hindi) or empty string
- notes: brief cultural or nuance note if relevant, or empty string`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLang: { type: Type.STRING },
              translatedText: { type: Type.STRING },
              alternatives: { type: Type.ARRAY, items: { type: Type.STRING } },
              pronunciation: { type: Type.STRING },
              notes: { type: Type.STRING },
            },
            required: ['detectedLang', 'translatedText', 'alternatives'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      detectedLang: parsed.detectedLang || params.sourceLang,
      translatedText: parsed.translatedText || '',
      alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.slice(0, 4) : [],
      pronunciation: parsed.pronunciation || '',
      notes: parsed.notes || '',
      tokensEstimate: Math.ceil((params.text.length + (parsed.translatedText?.length || 0)) / 3),
    };
  }

  async dictionaryLookup(params: {
    word: string;
    sourceLang: string;
    targetLang: string;
  }): Promise<DictionaryLookupResult> {
    const ai = getClient();
    const prompt = `Provide a comprehensive multilingual dictionary entry for the word or phrase "${params.word}".
Source language: ${params.sourceLang === 'auto' ? 'Auto-detect' : params.sourceLang}
Target translation language: ${params.targetLang}
Include accurate definition, translation, phonetic transcription (IPA or clear phonetic guide), part of speech, synonyms, antonyms, 3 realistic bilingual example sentences, grammar usage notes, and related words.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              word: { type: Type.STRING },
              language: { type: Type.STRING },
              targetLanguage: { type: Type.STRING },
              phonetic: { type: Type.STRING },
              partOfSpeech: { type: Type.STRING },
              definition: { type: Type.STRING },
              translation: { type: Type.STRING },
              synonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
              antonyms: { type: Type.ARRAY, items: { type: Type.STRING } },
              examples: { type: Type.ARRAY, items: { type: Type.STRING } },
              grammarNotes: { type: Type.STRING },
              relatedWords: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['word', 'language', 'targetLanguage', 'phonetic', 'partOfSpeech', 'definition', 'translation', 'synonyms', 'antonyms', 'examples', 'grammarNotes', 'relatedWords'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      ...parsed,
      tokensEstimate: Math.ceil((params.word.length + JSON.stringify(parsed).length) / 4),
    };
  }

  async assistWriting(params: {
    text: string;
    language: string;
    style: string;
    action: string;
    topic?: string;
  }): Promise<WritingAssistResult> {
    const ai = getClient();
    const prompt = `You are an expert multilingual editor and writing coach.
Language: ${params.language}
Requested Writing Style: ${params.style}
Requested Action: ${params.action}
${params.topic ? `Topic / Prompt: ${params.topic}` : ''}
Input Text:
"""
${params.text || '(No draft provided yet — generate guided starter material for the topic.)'}
"""
Perform the requested action cleanly in ${params.language}.
Return JSON with:
- improvedText: the full improved, rewritten, expanded, shortened, or starter text
- outline: array of clear outline bullet points
- suggestedTitles: array of 3 strong title options
- mistakesExplained: array of up to 6 key improvements/corrections with { original, correction, reason }
- stepByStepSuggestions: array of 3-5 actionable next-step coaching tips`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              improvedText: { type: Type.STRING },
              outline: { type: Type.ARRAY, items: { type: Type.STRING } },
              suggestedTitles: { type: Type.ARRAY, items: { type: Type.STRING } },
              mistakesExplained: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    original: { type: Type.STRING },
                    correction: { type: Type.STRING },
                    reason: { type: Type.STRING },
                  },
                  required: ['original', 'correction', 'reason'],
                },
              },
              stepByStepSuggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['improvedText', 'outline', 'suggestedTitles', 'mistakesExplained', 'stepByStepSuggestions'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      improvedText: parsed.improvedText || '',
      outline: Array.isArray(parsed.outline) ? parsed.outline : [],
      suggestedTitles: Array.isArray(parsed.suggestedTitles) ? parsed.suggestedTitles : [],
      mistakesExplained: Array.isArray(parsed.mistakesExplained) ? parsed.mistakesExplained : [],
      stepByStepSuggestions: Array.isArray(parsed.stepByStepSuggestions) ? parsed.stepByStepSuggestions : [],
      tokensEstimate: Math.ceil(((params.text?.length || 0) + (parsed.improvedText?.length || 0)) / 3),
    };
  }

  async generateQuickReplies(params: {
    category: string;
    language: string;
    targetLanguage: string;
    tone: string;
    purpose: string;
    context?: string;
  }): Promise<{ replies: QuickReplyItem[]; tokensEstimate: number }> {
    const ai = getClient();
    const prompt = `Generate 3 ready-to-send Quick Replies.
Category: ${params.category}
Primary Language: ${params.language}
Translation Language: ${params.targetLanguage}
Tone: ${params.tone}
Purpose: ${params.purpose}
${params.context ? `Conversation Context: ${params.context}` : ''}
For each reply provide:
- title: short 2-4 word label (e.g. "Warm & Direct")
- replyText: natural reply in ${params.language}
- translatedReply: accurate translation in ${params.targetLanguage}`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              replies: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    replyText: { type: Type.STRING },
                    translatedReply: { type: Type.STRING },
                  },
                  required: ['title', 'replyText', 'translatedReply'],
                },
              },
            },
            required: ['replies'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    const replies = Array.isArray(parsed.replies) ? parsed.replies : [];
    return {
      replies,
      tokensEstimate: Math.ceil(JSON.stringify(replies).length / 4),
    };
  }

  async explainVocabulary(params: {
    term: string;
    contextSentence: string;
    language: string;
    targetLanguage: string;
  }): Promise<{ explanation: string; translation: string; examples: string[]; tokensEstimate: number }> {
    const ai = getClient();
    const prompt = `Explain the word or phrase "${params.term}" as used in the sentence: "${params.contextSentence}".
Source Language: ${params.language}
Target Explanation Language: ${params.targetLanguage}
Return JSON with explanation, translation, and 2 short example sentences.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              explanation: { type: Type.STRING },
              translation: { type: Type.STRING },
              examples: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: ['explanation', 'translation', 'examples'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      explanation: parsed.explanation || '',
      translation: parsed.translation || '',
      examples: Array.isArray(parsed.examples) ? parsed.examples : [],
      tokensEstimate: Math.ceil(JSON.stringify(parsed).length / 4),
    };
  }

  async ocrAndTranslate(params: {
    base64Data: string;
    mimeType: string;
    targetLang: string;
    sourceLang?: string;
  }): Promise<OcrResult> {
    const ai = getClient();
    const imagePart = {
      inlineData: {
        mimeType: params.mimeType,
        data: params.base64Data,
      },
    };
    const prompt = `Extract all visible text from this image accurately (OCR), preserving logical lines and paragraphs.
${params.sourceLang && params.sourceLang !== 'auto' ? `Expected source language: ${params.sourceLang}` : 'Detect the source language automatically.'}
Then translate the extracted text into ${params.targetLang}.
Return JSON with detectedLang, extractedText, and translatedText.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [imagePart, { text: prompt }] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLang: { type: Type.STRING },
              extractedText: { type: Type.STRING },
              translatedText: { type: Type.STRING },
            },
            required: ['detectedLang', 'extractedText', 'translatedText'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      detectedLang: parsed.detectedLang || 'Unknown',
      extractedText: parsed.extractedText || '',
      translatedText: parsed.translatedText || '',
      tokensEstimate: Math.ceil(((parsed.extractedText?.length || 0) + (parsed.translatedText?.length || 0)) / 3) + 250,
    };
  }

  async transcribeAudio(params: {
    base64Audio: string;
    mimeType: string;
    languageHint?: string;
  }): Promise<{ transcript: string; detectedLang: string; tokensEstimate: number }> {
    const ai = getClient();
    const audioPart = {
      inlineData: {
        mimeType: params.mimeType,
        data: params.base64Audio,
      },
    };
    const prompt = params.languageHint && params.languageHint !== 'auto'
      ? `Transcribe this audio verbatim in ${params.languageHint}. Also identify the spoken language.`
      : 'Transcribe this audio verbatim in the language spoken. Also identify the spoken language.';

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: { parts: [audioPart, { text: prompt }] },
      })
    );

    const transcript = (response.text ?? '').trim();
    return {
      transcript,
      detectedLang: params.languageHint && params.languageHint !== 'auto' ? params.languageHint : 'Detected',
      tokensEstimate: Math.ceil(transcript.length / 3) + 150,
    };
  }

  async synthesizeSpeech(params: {
    text: string;
    voiceGender: 'female' | 'male';
    style?: string;
  }): Promise<{ audioBase64: string; mimeType: string }> {
    const ai = getClient();
    const voiceName = params.voiceGender === 'male' ? 'Charon' : 'Kore';

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: params.text.slice(0, 4000),
                speechMetadata: {
                  style: params.style || 'Clear, natural, articulate pronunciation',
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName },
            },
          },
        },
      })
    );

    const audioBase64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!audioBase64) {
      throw new Error('Speech synthesis returned empty audio payload.');
    }
    return {
      audioBase64,
      mimeType: 'audio/wav',
    };
  }

  async extractAndStructureDocument(params: {
    base64Data: string;
    mimeType: string;
    fileName: string;
  }): Promise<{ extractedText: string; detectedLang: string; tokensEstimate: number }> {
    const ai = getClient();
    const docPart = {
      inlineData: {
        mimeType: params.mimeType,
        data: params.base64Data,
      },
    };
    const prompt = `Extract all text from "${params.fileName}". Preserve headings (using markdown # / ##), paragraph breaks, bullet lists, and tables (using clean markdown tables where present). Detect the primary language.`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [docPart, { text: prompt }] },
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLang: { type: Type.STRING },
              extractedText: { type: Type.STRING },
            },
            required: ['detectedLang', 'extractedText'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      extractedText: parsed.extractedText || '',
      detectedLang: parsed.detectedLang || 'Unknown',
      tokensEstimate: Math.ceil((parsed.extractedText?.length || 0) / 3) + 300,
    };
  }

  async translateDocument(params: {
    text: string;
    sourceLang: string;
    targetLang: string;
  }): Promise<{ translatedText: string; detectedLang: string; tokensEstimate: number }> {
    const ai = getClient();
    const prompt = `Translate this document faithfully into ${params.targetLang}.
Source language: ${params.sourceLang === 'auto' ? 'Auto-detect' : params.sourceLang}
Preserve all markdown headings, paragraph breaks, lists, and table structures exactly as structured.
Document content:
"""
${params.text}
"""`;

    const response = await withRetry(() =>
      ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              detectedLang: { type: Type.STRING },
              translatedText: { type: Type.STRING },
            },
            required: ['detectedLang', 'translatedText'],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? '{}').trim());
    return {
      detectedLang: parsed.detectedLang || params.sourceLang,
      translatedText: parsed.translatedText || '',
      tokensEstimate: Math.ceil((params.text.length + (parsed.translatedText?.length || 0)) / 3),
    };
  }
}

export function getAIProvider(providerName = 'gemini'): IAIProvider {
  // Provider abstraction layer: swap or add providers here without rebuilding routes.
  switch (providerName) {
    case 'gemini':
    default:
      return new GeminiAIProvider();
  }
}
