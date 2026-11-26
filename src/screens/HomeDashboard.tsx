import React from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  Camera,
  FileText,
  Headphones,
  Keyboard,
  MessageSquarePlus,
  Mic,
  PenTool,
  Star,
  Type,
  WifiOff,
  CheckCircle2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LanguageSelect } from '../components/LanguageSelect';
import { getLanguageByCode } from '../data/languages';

export type ScreenId =
  | 'home'
  | 'text'
  | 'voice'
  | 'conversation'
  | 'image'
  | 'document'
  | 'keyboard'
  | 'dictionary'
  | 'writing'
  | 'guided'
  | 'quick_replies'
  | 'reader'
  | 'recorder'
  | 'history'
  | 'favorites'
  | 'offline'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'subscription'
  | 'admin';

interface HomeDashboardProps {
  sourceLang: string;
  targetLang: string;
  setSourceLang: (code: string) => void;
  setTargetLang: (code: string) => void;
  onSwapLanguages: () => void;
  onNavigate: (screen: ScreenId) => void;
  recentHistory: Array<{
    id: string;
    sourceLang: string;
    targetLang: string;
    sourceText: string;
    translatedText: string;
    mode: string;
  }>;
  favoriteWords: Array<{
    id: string;
    word: string;
    translation: string;
    language: string;
    targetLanguage: string;
  }>;
  downloadedPacksCount: number;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  sourceLang,
  targetLang,
  setSourceLang,
  setTargetLang,
  onSwapLanguages,
  onNavigate,
  recentHistory,
  favoriteWords,
  downloadedPacksCount,
}) => {
  const { user, profile, subscription, isOnline } = useAuth();
  const displayName = profile?.displayName || user?.displayName || 'Traveler';

  const quickTools: Array<{
    id: ScreenId;
    title: string;
    subtitle: string;
    icon: React.ComponentType<{ className?: string }>;
    accent: string;
  }> = [
    {
      id: 'text',
      title: 'Text Translator',
      subtitle: 'Instant neural translation, formal & informal styles',
      icon: Type,
      accent: 'text-[#1746A2] dark:text-[#FFBE3D]',
    },
    {
      id: 'document',
      title: 'Document Studio',
      subtitle: 'Import PDF, DOCX, TXT, RTF & export translated files',
      icon: FileText,
      accent: 'text-[#12B886]',
    },
    {
      id: 'dictionary',
      title: 'AI Dictionary',
      subtitle: 'Definitions, phonetics, synonyms & personal notebooks',
      icon: BookOpen,
      accent: 'text-[#1746A2] dark:text-[#FFBE3D]',
    },
    {
      id: 'writing',
      title: 'Writing Assistant',
      subtitle: '13 writing styles, grammar fixes & side-by-side edits',
      icon: PenTool,
      accent: 'text-[#12B886]',
    },
    {
      id: 'keyboard',
      title: 'Multilingual Keyboard',
      subtitle: "Ge'ez Fidel, Qubee, Arabic & English predictive typing",
      icon: Keyboard,
      accent: 'text-[#FFBE3D]',
    },
    {
      id: 'quick_replies',
      title: 'Quick Replies',
      subtitle: 'Ready-to-send messages across 10 everyday contexts',
      icon: MessageSquarePlus,
      accent: 'text-[#1746A2] dark:text-[#FFBE3D]',
    },
    {
      id: 'reader',
      title: 'AI Reader',
      subtitle: 'Sentence-highlighted read aloud & vocabulary help',
      icon: Headphones,
      accent: 'text-[#12B886]',
    },
    {
      id: 'image',
      title: 'Image OCR',
      subtitle: 'Snap signs, menus, or receipts and translate instantly',
      icon: Camera,
      accent: 'text-[#FFBE3D]',
    },
  ];

  return (
    <div className="space-y-8">
      {/* Greeting & Primary Language Control Strip */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-2">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Vavus_Global_Voice_Translator_Icon_6ea89db8.png"
                alt="VAvus"
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-xl object-cover"
              />
              <div>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
                  Welcome back, {displayName}
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Speak Any Language. Anywhere, Anytime. ·{' '}
                  {subscription?.plan === 'free'
                    ? 'Free Plan'
                    : subscription?.plan === 'premium_yearly'
                    ? 'Premium Yearly'
                    : 'Premium Monthly'}
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={() => onNavigate('voice')}
            className="min-h-[54px] px-7 py-3.5 rounded-2xl bg-[#1746A2] hover:bg-[#123882] text-white font-semibold text-sm flex items-center justify-center gap-3 shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Mic className="w-5 h-5 text-[#FFBE3D]" />
            <span>Start Voice Translation</span>
          </button>
        </div>

        {/* Source / Swap / Target Language Selector */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-end pt-2 border-t border-slate-100 dark:border-slate-800">
          <LanguageSelect
            label="Source Language"
            value={sourceLang}
            onChange={setSourceLang}
            includeAuto
            showCapabilityNote
          />
          <button
            type="button"
            onClick={onSwapLanguages}
            disabled={sourceLang === 'auto'}
            aria-label="Swap languages"
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-[#1746A2] dark:text-[#FFBE3D] disabled:opacity-40 transition-colors cursor-pointer self-center md:mb-5"
          >
            <ArrowLeftRight className="w-4 h-4" />
          </button>
          <LanguageSelect
            label="Target Language"
            value={targetLang}
            onChange={setTargetLang}
            showCapabilityNote
          />
        </div>
      </section>

      {/* Tool Cards Grid */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Language & Writing Studio
          </h2>
          <button
            onClick={() => onNavigate('conversation')}
            className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
          >
            Open Two-Person Conversation
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {quickTools.map((tool) => (
            <button
              key={tool.id}
              onClick={() => onNavigate(tool.id)}
              className="text-left rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-[#1746A2] dark:hover:border-[#12B886] transition-colors flex flex-col justify-between gap-4 cursor-pointer min-h-[132px]"
            >
              <tool.icon className={`w-6 h-6 ${tool.accent}`} />
              <div className="space-y-1">
                <div className="font-semibold text-sm text-slate-900 dark:text-white">
                  {tool.title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {tool.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Bottom 3-Column Overview: Recent Translations, Favorite Words, Offline Status */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Translations */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
              Recent Translations
            </h3>
            <button
              onClick={() => onNavigate('history')}
              className="text-xs font-medium text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
            >
              View all
            </button>
          </div>
          {recentHistory.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No translations saved yet. Start translating text, voice, or documents.
              </p>
              <button
                onClick={() => onNavigate('text')}
                className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
              >
                Open Text Translator
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentHistory.slice(0, 4).map((item) => (
                <div key={item.id} className="py-2.5 space-y-0.5">
                  <div className="text-[11px] text-slate-400 tabular-nums">
                    {getLanguageByCode(item.sourceLang).name} → {getLanguageByCode(item.targetLang).name} · {item.mode}
                  </div>
                  <div className="text-sm text-slate-900 dark:text-slate-100 truncate">
                    {item.sourceText}
                  </div>
                  <div className="text-xs text-[#12B886] truncate">{item.translatedText}</div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Favorite Words */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white flex items-center gap-1.5">
              <Star className="w-4 h-4 text-[#FFBE3D]" />
              <span>Favorite Vocabulary</span>
            </h3>
            <button
              onClick={() => onNavigate('dictionary')}
              className="text-xs font-medium text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
            >
              Notebook
            </button>
          </div>
          {favoriteWords.length === 0 ? (
            <div className="py-6 text-center space-y-2">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save words from the AI Dictionary to build your personal multilingual notebook.
              </p>
              <button
                onClick={() => onNavigate('dictionary')}
                className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
              >
                Explore Dictionary
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {favoriteWords.slice(0, 4).map((w) => (
                <div key={w.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {w.word}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {w.translation}
                    </div>
                  </div>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    {w.language} → {w.targetLanguage}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Offline Dictionary Status */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-white">
                Offline Dictionary Status
              </h3>
              {isOnline ? (
                <CheckCircle2 className="w-4 h-4 text-[#12B886]" />
              ) : (
                <WifiOff className="w-4 h-4 text-[#FFBE3D]" />
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {downloadedPacksCount > 0
                ? `${downloadedPacksCount} language pack(s) stored locally on this device for offline word lookups and phrase translation.`
                : 'No offline dictionary packs downloaded yet. Download Amharic, Afaan Oromo, Tigrinya, Arabic, or English packs for offline lookup.'}
            </p>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              Connectivity: {isOnline ? 'Online · Cloud AI & Sync active' : 'Offline · Local packs & drafts active'}
            </div>
          </div>

          <button
            onClick={() => onNavigate('offline')}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 transition-colors cursor-pointer"
          >
            Manage Offline Packs &amp; Drafts
          </button>
        </div>
      </section>
    </div>
  );
};
