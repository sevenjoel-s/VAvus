import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Delete,
  Keyboard,
  Loader2,
  Mic,
  Smile,
  Sparkles,
  Wand2,
} from 'lucide-react';
import {
  ARABIC_ROWS,
  AUTO_CORRECTIONS,
  COMMON_EMOJIS,
  ENGLISH_ROWS,
  GEEZ_FIDEL_CONSONANTS,
  OROMO_QUBEE_EXTRAS,
  PREDICTIVE_WORDS,
  TIGRINYA_EXTRA_CONSONANTS,
  type FidelRow,
} from '../data/keyboardLayouts';
import { assistWritingAI, translateWithAI } from '../lib/aiClient';
import { LanguageSelect } from '../components/LanguageSelect';
import { getLanguageByCode } from '../data/languages';
import { useAuth } from '../context/AuthContext';
import { updateUserSettings } from '../lib/firestoreService';

export const MultilingualKeyboardScreen: React.FC = () => {
  const { user, settings, isOnline } = useAuth();
  const [kbLang, setKbLang] = useState<'am' | 'ti' | 'om' | 'en' | 'ar'>(
    (['am', 'ti', 'om', 'en', 'ar'].includes(settings.keyboardLayout)
      ? settings.keyboardLayout
      : 'am') as 'am' | 'ti' | 'om' | 'en' | 'ar'
  );
  const [translateTarget, setTranslateTarget] = useState('en');
  const [text, setText] = useState('');
  const [liveTranslation, setLiveTranslation] = useState('');
  const [selectedFidel, setSelectedFidel] = useState<FidelRow>(GEEZ_FIDEL_CONSONANTS[0]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [caps, setCaps] = useState(false);
  const [kbSize, setKbSize] = useState<'compact' | 'medium' | 'large'>(settings.keyboardSize || 'medium');
  const [kbTheme, setKbTheme] = useState<'royal' | 'emerald' | 'amber' | 'slate'>(settings.keyboardTheme || 'royal');
  const [grammarFeedback, setGrammarFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);

  const fidelRows = useMemo(
    () => (kbLang === 'ti' ? [...GEEZ_FIDEL_CONSONANTS, ...TIGRINYA_EXTRA_CONSONANTS] : GEEZ_FIDEL_CONSONANTS),
    [kbLang]
  );

  const currentWord = useMemo(() => {
    const parts = text.split(/\s+/);
    return parts[parts.length - 1] || '';
  }, [text]);

  const suggestions = useMemo(() => {
    const pool = PREDICTIVE_WORDS[kbLang] || PREDICTIVE_WORDS.en;
    if (!currentWord) return pool.slice(0, 5);
    const lower = currentWord.toLowerCase();
    const matches = pool.filter((w) => w.toLowerCase().startsWith(lower));
    return (matches.length > 0 ? matches : pool).slice(0, 5);
  }, [kbLang, currentWord]);

  const insertChar = (ch: string) => {
    setText((prev) => prev + ch);
  };

  const handleSpace = () => {
    const parts = text.split(/(\s+)/);
    const last = parts[parts.length - 1];
    if (last && AUTO_CORRECTIONS[last.toLowerCase()]) {
      parts[parts.length - 1] = AUTO_CORRECTIONS[last.toLowerCase()];
      setText(parts.join('') + ' ');
      return;
    }
    setText((prev) => prev + ' ');
  };

  const applySuggestion = (word: string) => {
    if (!currentWord) {
      setText((prev) => prev + word + ' ');
      return;
    }
    const idx = text.lastIndexOf(currentWord);
    setText(text.slice(0, idx) + word + ' ');
  };

  const handleBackspace = () => {
    setText((prev) => prev.slice(0, -1));
  };

  const handleTranslateNow = async () => {
    if (!text.trim() || !isOnline) return;
    setBusy(true);
    try {
      const res = await translateWithAI({
        text: text.trim(),
        sourceLang: getLanguageByCode(kbLang).name,
        targetLang: getLanguageByCode(translateTarget).name,
        style: 'neutral',
      });
      setLiveTranslation(res.translatedText);
    } catch {
      // Ignore transient errors
    } finally {
      setBusy(false);
    }
  };

  const handleGrammarCheck = async () => {
    if (!text.trim() || !isOnline) return;
    setBusy(true);
    setGrammarFeedback('');
    try {
      const res = await assistWritingAI({
        text,
        language: getLanguageByCode(kbLang).name,
        style: 'Clear & Natural',
        action: 'Fix spelling and grammar',
      });
      setText(res.improvedText);
      setGrammarFeedback(res.mistakesExplained[0]?.reason || 'Spelling and grammar polished.');
    } catch (err) {
      setGrammarFeedback(err instanceof Error ? err.message : 'Check failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleVoiceType = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setGrammarFeedback('Live browser voice typing is unavailable in this browser. Use Voice Translator for server-side speech.');
      return;
    }
    const rec = new SpeechRec() as {
      lang: string;
      onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = getLanguageByCode(kbLang).bcp47;
    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript || '';
      if (spoken) setText((p) => (p ? `${p} ${spoken}` : spoken));
    };
    rec.onerror = () => setVoiceActive(false);
    rec.onend = () => setVoiceActive(false);
    setVoiceActive(true);
    rec.start();
  };

  const persistKbPreferences = (size: 'compact' | 'medium' | 'large', theme: 'royal' | 'emerald' | 'amber' | 'slate') => {
    if (user) {
      updateUserSettings(user.uid, { keyboardSize: size, keyboardTheme: theme, keyboardLayout: kbLang }).catch(() => {});
    }
  };

  const keyHeight = kbSize === 'compact' ? 'h-9 text-xs' : kbSize === 'large' ? 'h-13 text-base' : 'h-11 text-sm';
  const themeBg =
    kbTheme === 'royal'
      ? 'bg-[#1746A2]/10 border-[#1746A2]/30 dark:bg-slate-900'
      : kbTheme === 'emerald'
      ? 'bg-[#12B886]/10 border-[#12B886]/30 dark:bg-slate-900'
      : kbTheme === 'amber'
      ? 'bg-[#FFBE3D]/15 border-[#FFBE3D]/40 dark:bg-slate-900'
      : 'bg-slate-100 border-slate-200 dark:bg-slate-900 dark:border-slate-800';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Keyboard className="w-6 h-6 text-[#FFBE3D]" />
            <span>VAvus Multilingual Keyboard</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            In-app Ge&apos;ez Fidel, Afaan Oromo Qubee, Arabic, and English keyboard workspace with predictive words, spell/grammar check, and live translation. (Web in-app workspace; system-wide OS keyboard requires native mobile IME installation.)
          </p>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              ['am', 'አማርኛ Amharic'],
              ['ti', 'ትግርኛ Tigrinya'],
              ['om', 'Afaan Oromo'],
              ['en', 'English'],
              ['ar', 'العربية Arabic'],
            ] as const
          ).map(([code, label]) => (
            <button
              key={code}
              onClick={() => setKbLang(code)}
              className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                kbLang === code
                  ? 'bg-[#1746A2] text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Keyboard size"
            value={kbSize}
            onChange={(e) => {
              const s = e.target.value as 'compact' | 'medium' | 'large';
              setKbSize(s);
              persistKbPreferences(s, kbTheme);
            }}
            className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium"
          >
            <option value="compact">Compact Keys</option>
            <option value="medium">Medium Keys</option>
            <option value="large">Large Keys</option>
          </select>

          <select
            aria-label="Keyboard theme"
            value={kbTheme}
            onChange={(e) => {
              const t = e.target.value as 'royal' | 'emerald' | 'amber' | 'slate';
              setKbTheme(t);
              persistKbPreferences(kbSize, t);
            }}
            className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs font-medium"
          >
            <option value="royal">Royal Blue Theme</option>
            <option value="emerald">Fresh Green Theme</option>
            <option value="amber">Golden Amber Theme</option>
            <option value="slate">Neutral Slate</option>
          </select>
        </div>
      </div>

      {/* Composing Area + Live Translation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <textarea
            dir={kbLang === 'ar' ? 'rtl' : 'ltr'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            placeholder="Tap keys below or type with your hardware keyboard..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3.5 text-base focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleGrammarCheck}
              disabled={busy || !text.trim()}
              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#12B886] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wand2 className="w-3.5 h-3.5" />}
              <span>Check Spelling &amp; Grammar</span>
            </button>
            <button
              onClick={handleVoiceType}
              className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                voiceActive ? 'border-rose-500 text-rose-600' : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <Mic className="w-3.5 h-3.5" />
              <span>{voiceActive ? 'Listening...' : 'Voice Type'}</span>
            </button>
            <button
              onClick={() => {
                navigator.clipboard.writeText(text);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-[#12B886]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
            <button
              onClick={async () => {
                const clip = await navigator.clipboard.readText().catch(() => '');
                if (clip) setText((p) => p + clip);
              }}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
            >
              Paste
            </button>
          </div>
          {grammarFeedback && <p className="text-xs text-[#12B886]">{grammarFeedback}</p>}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <LanguageSelect value={translateTarget} onChange={setTranslateTarget} className="flex-1" />
            <button
              onClick={handleTranslateNow}
              disabled={busy || !text.trim()}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FFBE3D]" />
              <span>Translate</span>
            </button>
          </div>
          <div className="min-h-[96px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 text-sm text-slate-800 dark:text-slate-100">
            {liveTranslation || 'Live translation while typing will appear here when you click Translate.'}
          </div>
        </div>
      </div>

      {/* Keyboard Surface */}
      <div className={`rounded-2xl border p-4 space-y-3 ${themeBg}`}>
        {/* Predictive Word Bar */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <span className="text-[11px] font-medium text-slate-500 shrink-0">Suggestions:</span>
          {suggestions.map((word) => (
            <button
              key={word}
              onClick={() => applySuggestion(word)}
              className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium hover:border-[#1746A2] cursor-pointer whitespace-nowrap shrink-0"
            >
              {word}
            </button>
          ))}
        </div>

        {/* Emoji Bar */}
        {showEmoji && (
          <div className="flex flex-wrap gap-2 p-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
            {COMMON_EMOJIS.map((em) => (
              <button
                key={em}
                onClick={() => insertChar(em)}
                className="w-9 h-9 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-lg cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        )}

        {/* Ge'ez Fidel Layout (Amharic / Tigrinya) */}
        {(kbLang === 'am' || kbLang === 'ti') && (
          <div className="space-y-2.5">
            {/* 7 Vowel Orders for Selected Consonant */}
            <div className="flex items-center gap-2 p-2 rounded-xl bg-white dark:bg-slate-800 border border-[#1746A2]/30">
              <span className="text-[11px] font-semibold text-[#1746A2] dark:text-[#FFBE3D] px-2 shrink-0">
                7 Orders ({selectedFidel.latin}):
              </span>
              <div className="grid grid-cols-7 gap-1.5 flex-1">
                {selectedFidel.orders.map((ord) => (
                  <button
                    key={ord}
                    onClick={() => insertChar(ord)}
                    className={`${keyHeight} rounded-lg bg-[#1746A2] text-white font-semibold hover:bg-[#123882] transition-colors cursor-pointer`}
                  >
                    {ord}
                  </button>
                ))}
              </div>
            </div>

            {/* Base Consonants Grid */}
            <div className="grid grid-cols-6 sm:grid-cols-11 gap-1.5">
              {fidelRows.map((row) => (
                <button
                  key={row.base}
                  onClick={() => setSelectedFidel(row)}
                  onDoubleClick={() => insertChar(row.base)}
                  className={`${keyHeight} rounded-lg border font-medium flex flex-col items-center justify-center transition-colors cursor-pointer ${
                    selectedFidel.base === row.base
                      ? 'bg-[#12B886] text-white border-[#12B886]'
                      : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white hover:border-[#1746A2]'
                  }`}
                >
                  <span>{row.base}</span>
                  <span className="text-[9px] opacity-70 leading-none">{row.latin}</span>
                </button>
              ))}
              {['።', '፣', '፤', '?', '!'].map((p) => (
                <button
                  key={p}
                  onClick={() => insertChar(p)}
                  className={`${keyHeight} rounded-lg bg-slate-200 dark:bg-slate-700 font-semibold cursor-pointer`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* English & Afaan Oromo Layout */}
        {(kbLang === 'en' || kbLang === 'om') && (
          <div className="space-y-1.5">
            {kbLang === 'om' && (
              <div className="flex flex-wrap gap-1.5 pb-1">
                {OROMO_QUBEE_EXTRAS.map((item) => (
                  <button
                    key={item}
                    onClick={() => insertChar(caps ? item.toUpperCase() : item)}
                    className="px-3 py-1.5 rounded-lg bg-[#12B886] text-white text-xs font-semibold cursor-pointer"
                  >
                    {caps ? item.toUpperCase() : item}
                  </button>
                ))}
              </div>
            )}
            {ENGLISH_ROWS.map((row, idx) => (
              <div key={idx} className="flex justify-center gap-1.5">
                {row.map((k) => {
                  const ch = caps ? k.toUpperCase() : k;
                  return (
                    <button
                      key={k}
                      onClick={() => insertChar(ch)}
                      className={`flex-1 max-w-[54px] ${keyHeight} rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium hover:border-[#1746A2] cursor-pointer`}
                    >
                      {ch}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {/* Arabic Layout */}
        {kbLang === 'ar' && (
          <div className="space-y-1.5" dir="rtl">
            {ARABIC_ROWS.map((row, idx) => (
              <div key={idx} className="flex justify-center gap-1.5">
                {row.map((k) => (
                  <button
                    key={k}
                    onClick={() => insertChar(k)}
                    className={`flex-1 max-w-[52px] ${keyHeight} rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 font-medium hover:border-[#1746A2] cursor-pointer`}
                  >
                    {k}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}

        {/* Bottom Function Row */}
        <div className="flex items-center gap-2 pt-1">
          {(kbLang === 'en' || kbLang === 'om') && (
            <button
              onClick={() => setCaps((c) => !c)}
              className={`px-3.5 ${keyHeight} rounded-xl font-semibold cursor-pointer ${
                caps ? 'bg-[#1746A2] text-white' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Shift
            </button>
          )}
          <button
            onClick={() => setShowEmoji((e) => !e)}
            aria-label="Toggle emoji picker"
            className={`px-3.5 ${keyHeight} rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center justify-center`}
          >
            <Smile className="w-4 h-4 text-[#FFBE3D]" />
          </button>
          <button
            onClick={handleSpace}
            className={`flex-1 ${keyHeight} rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer`}
          >
            Space ({getLanguageByCode(kbLang).nativeName})
          </button>
          <button
            onClick={() => insertChar('\n')}
            className={`px-4 ${keyHeight} rounded-xl bg-[#1746A2] text-white text-xs font-semibold cursor-pointer`}
          >
            Return
          </button>
          <button
            onClick={handleBackspace}
            aria-label="Backspace"
            className={`px-4 ${keyHeight} rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 cursor-pointer flex items-center justify-center`}
          >
            <Delete className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
