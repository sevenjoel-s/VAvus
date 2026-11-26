import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Bookmark,
  Check,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import { translateWithAI, type TranslateResponse } from '../lib/aiClient';
import { saveTranslationRecord, toggleFavoriteTranslation } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import { downloadDocxFile, downloadPdfFile, downloadTextFile, shareContent } from '../lib/exportUtils';

interface TextTranslatorScreenProps {
  sourceLang: string;
  targetLang: string;
  setSourceLang: (code: string) => void;
  setTargetLang: (code: string) => void;
  onSwapLanguages: () => void;
}

export const TextTranslatorScreen: React.FC<TextTranslatorScreenProps> = ({
  sourceLang,
  targetLang,
  setSourceLang,
  setTargetLang,
  onSwapLanguages,
}) => {
  const { user, isOnline } = useAuth();
  const [sourceText, setSourceText] = useState('');
  const [style, setStyle] = useState<'neutral' | 'formal' | 'informal'>('neutral');
  const [result, setResult] = useState<TranslateResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedId, setSavedId] = useState<string>('');
  const [isFavorited, setIsFavorited] = useState(false);
  const [statusNote, setStatusNote] = useState('');

  const targetCap = getLanguageByCode(targetLang);
  const sourceCap = sourceLang === 'auto' ? null : getLanguageByCode(sourceLang);

  const handleTranslate = async () => {
    if (!sourceText.trim()) return;
    if (!isOnline) {
      setError(
        'Cloud AI neural translation requires an internet connection. Switch to Offline Downloads to search downloaded dictionary packs.'
      );
      return;
    }
    setLoading(true);
    setError('');
    setStatusNote('');
    setSavedId('');
    setIsFavorited(false);

    try {
      const res = await translateWithAI({
        text: sourceText.trim(),
        sourceLang: sourceLang === 'auto' ? 'auto' : getLanguageByCode(sourceLang).name,
        targetLang: targetCap.name,
        style,
      });
      setResult(res);
      if (user) {
        const id = await saveTranslationRecord({
          uid: user.uid,
          sourceLang,
          targetLang,
          detectedLang: res.detectedLang,
          sourceText: sourceText.trim(),
          translatedText: res.translatedText,
          style,
          alternatives: res.alternatives,
          mode: 'text',
        });
        setSavedId(id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!result?.translatedText) return;
    await navigator.clipboard.writeText(result.translatedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleFavorite = async () => {
    if (!user || !result?.translatedText) return;
    const favId = await toggleFavoriteTranslation({
      uid: user.uid,
      sourceLang,
      targetLang,
      sourceText,
      translatedText: result.translatedText,
      translationId: savedId || undefined,
    });
    setIsFavorited(Boolean(favId));
    setStatusNote(favId ? 'Saved to Favorites.' : 'Removed from Favorites.');
  };

  const handleShare = async () => {
    if (!result?.translatedText) return;
    const outcome = await shareContent({
      title: `VAvus Translation (${targetCap.name})`,
      text: `${sourceText}\n\n---\n${result.translatedText}`,
    });
    setStatusNote(outcome === 'shared' ? 'Shared via device.' : 'Translation copied for sharing.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            AI Text Translator
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Instant translation with auto-detection, formal/informal registers, alternatives, and side-by-side comparison.
          </p>
        </div>

        {/* Register selector */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
          {(['neutral', 'formal', 'informal'] as const).map((s) => (
            <button
              key={s}
              onClick={() => setStyle(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                style === s
                  ? 'bg-white dark:bg-slate-900 text-[#1746A2] dark:text-[#FFBE3D] shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Language Bar */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <LanguageSelect value={sourceLang} onChange={setSourceLang} includeAuto />
        <button
          type="button"
          onClick={onSwapLanguages}
          disabled={sourceLang === 'auto'}
          aria-label="Swap languages"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-[#1746A2] dark:text-[#FFBE3D] disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
        <LanguageSelect value={targetLang} onChange={setTargetLang} />
      </div>

      {/* Side-by-Side Comparison Panels */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Source Panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {sourceLang === 'auto'
                ? result?.detectedLang
                  ? `Detected: ${result.detectedLang}`
                  : 'Auto-detect source'
                : `${sourceCap?.name} (${sourceCap?.nativeName})`}
            </span>
            <span className="tabular-nums">{sourceText.length} / 10,000</span>
          </div>

          <textarea
            dir={sourceCap?.rtl ? 'rtl' : 'ltr'}
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
            rows={7}
            maxLength={10000}
            placeholder="Type or paste text in any language..."
            className="w-full resize-y rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-950 p-4 text-base text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SpeechAudioControls text={sourceText} languageCode={sourceLang === 'auto' ? 'en' : sourceLang} label="Play Source" />
            <div className="flex items-center gap-2">
              {sourceText && (
                <button
                  type="button"
                  onClick={() => {
                    setSourceText('');
                    setResult(null);
                  }}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={handleTranslate}
                disabled={loading || !sourceText.trim()}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] disabled:opacity-50 inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#FFBE3D]" />}
                <span>Translate</span>
              </button>
            </div>
          </div>
        </div>

        {/* Target Panel */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>
              {targetCap.name} ({targetCap.nativeName}) · {style}
            </span>
            {result?.latencyMs ? (
              <span className="tabular-nums">{result.latencyMs} ms</span>
            ) : null}
          </div>

          <div
            dir={targetCap.rtl ? 'rtl' : 'ltr'}
            className="min-h-[196px] rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950 p-4 text-base text-slate-900 dark:text-slate-100 whitespace-pre-wrap"
          >
            {loading ? (
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-[#1746A2]" />
                <span>Translating with VAvus Cloud AI...</span>
              </div>
            ) : error ? (
              <div className="space-y-3 text-sm text-rose-600 dark:text-rose-400">
                <p>{error}</p>
                <button
                  onClick={handleTranslate}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Retry translation
                </button>
              </div>
            ) : result?.translatedText ? (
              <div className="space-y-3">
                <p className="leading-relaxed">{result.translatedText}</p>
                {result.pronunciation && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                    Pronunciation: <span className="font-mono">{result.pronunciation}</span>
                  </p>
                )}
                {result.notes && (
                  <p className="text-xs text-[#12B886]">Nuance: {result.notes}</p>
                )}
              </div>
            ) : (
              <span className="text-sm text-slate-400">
                Translated text will appear here for side-by-side comparison.
              </span>
            )}
          </div>

          {result?.translatedText && (
            <div className="space-y-3">
              <SpeechAudioControls text={result.translatedText} languageCode={targetLang} label="Listen" />

              <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#12B886]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleFavorite}
                  className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                    isFavorited
                      ? 'border-[#FFBE3D] bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-[#FFBE3D]'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>{isFavorited ? 'Favorited' : 'Favorite'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleShare}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={() => downloadTextFile('vavus-translation', `${sourceText}\n\n---\n${result.translatedText}`)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadPdfFile(
                      'vavus-translation',
                      `VAvus Translation (${targetCap.name})`,
                      `Original:\n${sourceText}\n\nTranslation:\n${result.translatedText}`
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadDocxFile(
                      'vavus-translation',
                      `VAvus Translation (${targetCap.name})`,
                      `Original:\n${sourceText}\n\nTranslation:\n${result.translatedText}`
                    )
                  }
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>DOCX</span>
                </button>
              </div>

              {statusNote && (
                <p className="text-xs text-[#12B886] font-medium flex items-center gap-1.5">
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{statusNote}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Alternative Translations */}
      {result?.alternatives && result.alternatives.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Alternative Translation Suggestions
          </h2>
          <div className="grid sm:grid-cols-3 gap-3">
            {result.alternatives.map((alt, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 flex items-start justify-between gap-2"
              >
                <p className="text-sm text-slate-700 dark:text-slate-200">{alt}</p>
                <button
                  onClick={() => navigator.clipboard.writeText(alt)}
                  aria-label="Copy alternative"
                  className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
