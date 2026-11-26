import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpenCheck,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Upload,
} from 'lucide-react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { LanguageSelect } from '../components/LanguageSelect';
import {
  blobToBase64,
  explainVocabularyAI,
  ocrTranslateAI,
  synthesizeSpeechAI,
} from '../lib/aiClient';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';

interface AIReaderScreenProps {
  initialTitle?: string;
  initialText?: string;
  initialLang?: string;
  savedDocuments: Array<{
    id: string;
    fileName: string;
    detectedLanguage: string;
    extractedText: string;
    readingProgress: number;
  }>;
}

export const AIReaderScreen: React.FC<AIReaderScreenProps> = ({
  initialTitle = 'Reading Passage',
  initialText = '',
  initialLang = 'en',
  savedDocuments,
}) => {
  const { isOnline } = useAuth();
  const [title, setTitle] = useState(initialTitle);
  const [text, setText] = useState(
    initialText ||
      'VAvus helps people read, translate, and understand complex articles in any language. Select any word below to see an instant definition and example sentences, or press Play to listen with sentence highlighting.'
  );
  const [language, setLanguage] = useState(initialLang);
  const [explainTargetLang, setExplainTargetLang] = useState('en');
  const [activeDocId, setActiveDocId] = useState('');
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(-1);
  const [isReading, setIsReading] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>('female');
  const [speed, setSpeed] = useState(1.0);
  const [selectedWord, setSelectedWord] = useState('');
  const [vocabResult, setVocabResult] = useState<{
    explanation: string;
    translation: string;
    examples: string[];
  } | null>(null);
  const [vocabLoading, setVocabLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [error, setError] = useState('');

  const stopFlagRef = useRef(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (initialText) {
      setTitle(initialTitle);
      setText(initialText);
      setLanguage(initialLang);
    }
  }, [initialTitle, initialText, initialLang]);

  const sentences = useMemo(() => {
    return text
      .split(/(?<=[.!?።؟\n])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }, [text]);

  const progressPct =
    sentences.length > 0 && activeSentenceIdx >= 0
      ? Math.round(((activeSentenceIdx + 1) / sentences.length) * 100)
      : 0;

  const saveProgress = async (pct: number) => {
    if (!activeDocId || !isOnline) return;
    await updateDoc(doc(db, 'documents', activeDocId), {
      readingProgress: pct,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
  };

  const stopReading = () => {
    stopFlagRef.current = true;
    setIsReading(false);
    setIsPaused(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  };

  const playFromSentence = async (startIdx: number) => {
    if (sentences.length === 0) return;
    stopReading();
    stopFlagRef.current = false;
    setIsReading(true);
    setIsPaused(false);
    setError('');

    const langCap = getLanguageByCode(language);

    for (let i = startIdx; i < sentences.length; i++) {
      if (stopFlagRef.current) break;
      setActiveSentenceIdx(i);
      const pct = Math.round(((i + 1) / sentences.length) * 100);
      saveProgress(pct);

      const sentence = sentences[i];

      if (isOnline) {
        try {
          const { audioBase64 } = await synthesizeSpeechAI({
            text: sentence,
            voiceGender,
            style: `Clear expressive reader in ${langCap.name}`,
          });
          if (stopFlagRef.current) break;
          await new Promise<void>((resolve) => {
            const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
            audio.playbackRate = speed;
            audioRef.current = audio;
            audio.onended = () => resolve();
            audio.onerror = () => resolve();
            audio.play().catch(() => resolve());
          });
        } catch (err) {
          setError(err instanceof Error ? err.message : 'TTS playback failed.');
          break;
        }
      } else if ('speechSynthesis' in window && langCap.browserTtsLikely) {
        await new Promise<void>((resolve) => {
          const utter = new SpeechSynthesisUtterance(sentence);
          utter.lang = langCap.bcp47;
          utter.rate = speed;
          utter.onend = () => resolve();
          utter.onerror = () => resolve();
          window.speechSynthesis.speak(utter);
        });
      } else {
        setError(`Offline audio playback is unavailable for ${langCap.name}.`);
        break;
      }
    }

    if (!stopFlagRef.current) {
      setIsReading(false);
    }
  };

  const handlePauseResume = () => {
    if (audioRef.current) {
      if (isPaused) {
        audioRef.current.play();
        setIsPaused(false);
      } else {
        audioRef.current.pause();
        setIsPaused(true);
      }
      return;
    }
    if ('speechSynthesis' in window) {
      if (isPaused) {
        window.speechSynthesis.resume();
        setIsPaused(false);
      } else {
        window.speechSynthesis.pause();
        setIsPaused(true);
      }
    }
  };

  const handleExplainTerm = async (term: string, sentence: string) => {
    const clean = term.replace(/[.,!?;:"'()።፣]/g, '').trim();
    if (!clean) return;
    setSelectedWord(clean);
    if (!isOnline) {
      setError('Vocabulary explanation requires an internet connection.');
      return;
    }
    setVocabLoading(true);
    setError('');
    try {
      const res = await explainVocabularyAI({
        term: clean,
        contextSentence: sentence,
        language: getLanguageByCode(language).name,
        targetLanguage: getLanguageByCode(explainTargetLang).name,
      });
      setVocabResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to explain term.');
    } finally {
      setVocabLoading(false);
    }
  };

  const handleImageOcrImport = async (file: File) => {
    if (!isOnline) {
      setError('Image OCR import requires an internet connection.');
      return;
    }
    setOcrLoading(true);
    setError('');
    try {
      const b64 = await blobToBase64(file);
      const res = await ocrTranslateAI({
        base64Data: b64,
        mimeType: file.type || 'image/png',
        targetLang: getLanguageByCode(explainTargetLang).name,
      });
      setTitle(file.name);
      setText(res.extractedText);
      setActiveSentenceIdx(-1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OCR import failed.');
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Headphones className="w-6 h-6 text-[#12B886]" />
            <span>AI Intelligent Reader</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Listen with live sentence highlighting, tap any word to translate &amp; explain vocabulary, and save reading progress.
          </p>
        </div>

        <label className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 self-start">
          {ocrLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
          <span>Import Scanned Image (OCR)</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleImageOcrImport(f);
            }}
          />
        </label>
      </div>

      {/* Controls Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Load Saved Document</label>
            <select
              value={activeDocId}
              onChange={(e) => {
                const docItem = savedDocuments.find((d) => d.id === e.target.value);
                if (docItem) {
                  stopReading();
                  setActiveDocId(docItem.id);
                  setTitle(docItem.fileName);
                  setText(docItem.extractedText);
                  setLanguage(docItem.detectedLanguage || 'en');
                  setActiveSentenceIdx(-1);
                }
              }}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm"
            >
              <option value="">Custom / Pasted Passage</option>
              {savedDocuments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.fileName} ({d.readingProgress}% read)
                </option>
              ))}
            </select>
          </div>
          <LanguageSelect label="Passage Language" value={language} onChange={setLanguage} />
          <LanguageSelect label="Explain Vocabulary In" value={explainTargetLang} onChange={setExplainTargetLang} />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => (isReading ? handlePauseResume() : playFromSentence(Math.max(0, activeSentenceIdx)))}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isReading && !isPaused ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isReading && !isPaused ? 'Pause Reading' : isPaused ? 'Resume' : 'Read Aloud'}</span>
            </button>

            {isReading && (
              <button
                type="button"
                onClick={stopReading}
                className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            )}

            <select
              value={voiceGender}
              onChange={(e) => setVoiceGender(e.target.value as 'female' | 'male')}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
            >
              <option value="female">Female Voice</option>
              <option value="male">Male Voice</option>
            </select>

            <select
              value={speed}
              onChange={(e) => setSpeed(Number(e.target.value))}
              className="min-h-[42px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs tabular-nums"
            >
              <option value={0.75}>0.75x Speed</option>
              <option value={1}>1.0x Speed</option>
              <option value={1.25}>1.25x Speed</option>
              <option value={1.5}>1.5x Speed</option>
            </select>
          </div>

          <div className="text-xs font-medium text-slate-500 tabular-nums">
            Progress: {progressPct}% ({sentences.length} sentences)
          </div>
        </div>
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>

      {/* Main Reader Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">{title}</h2>
            <span className="text-xs text-slate-400">Tap a sentence to read · Tap any word to explain</span>
          </div>

          <div className="space-y-3 leading-relaxed text-base">
            {sentences.map((sentence, idx) => (
              <div
                key={idx}
                className={`p-3 rounded-xl transition-colors ${
                  idx === activeSentenceIdx
                    ? 'bg-[#FFBE3D]/20 border border-[#FFBE3D]'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap gap-x-1.5 gap-y-1">
                    {sentence.split(/\s+/).map((word, wIdx) => (
                      <button
                        key={wIdx}
                        type="button"
                        onClick={() => handleExplainTerm(word, sentence)}
                        className="hover:underline hover:text-[#1746A2] dark:hover:text-[#FFBE3D] text-left cursor-pointer"
                      >
                        {word}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => playFromSentence(idx)}
                    aria-label="Read from this paragraph"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-[#1746A2] shrink-0 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <details className="pt-3 border-t border-slate-100 dark:border-slate-800">
            <summary className="text-xs font-semibold text-slate-500 cursor-pointer">
              Edit or Paste Custom Text
            </summary>
            <textarea
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setActiveSentenceIdx(-1);
              }}
              rows={5}
              className="mt-2 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
            />
          </details>
        </div>

        {/* Vocabulary Explainer Panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpenCheck className="w-4 h-4 text-[#1746A2] dark:text-[#FFBE3D]" />
            <span>Vocabulary Explainer</span>
          </h3>

          {vocabLoading ? (
            <div className="flex items-center gap-2 text-xs text-slate-500 py-8">
              <Loader2 className="w-4 h-4 animate-spin text-[#1746A2]" />
              <span>Explaining &ldquo;{selectedWord}&rdquo;...</span>
            </div>
          ) : vocabResult ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#FFBE3D]" />
                <span className="font-bold text-lg text-slate-900 dark:text-white">{selectedWord}</span>
              </div>
              <div className="text-sm font-semibold text-[#12B886]">{vocabResult.translation}</div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {vocabResult.explanation}
              </p>
              {vocabResult.examples.length > 0 && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="text-xs font-semibold text-slate-500">Examples</div>
                  {vocabResult.examples.map((ex, i) => (
                    <p key={i} className="text-xs text-slate-600 dark:text-slate-400">
                      • {ex}
                    </p>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Click or tap any word inside the reading passage to translate it and get a clear contextual explanation.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
