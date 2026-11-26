import React, { useState } from 'react';
import {
  Bell,
  CheckCheck,
  Copy,
  History,
  Search,
  Share2,
  Star,
  Trash2,
} from 'lucide-react';
import { doc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { deleteUserDocument } from '../lib/firestoreService';
import { getLanguageByCode } from '../data/languages';
import { shareContent } from '../lib/exportUtils';

interface LibraryScreensProps {
  tab: 'history' | 'favorites' | 'notifications';
  historyItems: Array<{
    id: string;
    mode: string;
    sourceLang: string;
    targetLang: string;
    sourceText: string;
    translatedText: string;
  }>;
  favoriteItems: Array<{
    id: string;
    sourceLang: string;
    targetLang: string;
    sourceText: string;
    translatedText: string;
  }>;
  notifications: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    isRead: boolean;
  }>;
}

export const LibraryScreens: React.FC<LibraryScreensProps> = ({
  tab,
  historyItems,
  favoriteItems,
  notifications,
}) => {
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState('all');

  if (tab === 'history') {
    const filtered = historyItems.filter((item) => {
      const matchesMode = modeFilter === 'all' || item.mode === modeFilter;
      const matchesText =
        !search.trim() ||
        item.sourceText.toLowerCase().includes(search.toLowerCase()) ||
        item.translatedText.toLowerCase().includes(search.toLowerCase());
      return matchesMode && matchesText;
    });

    return (
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <History className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
              <span>Translation History</span>
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Chronological cloud history across text, voice, conversation, image OCR, and document translations.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
            {['all', 'text', 'voice', 'conversation', 'image'].map((m) => (
              <button
                key={m}
                onClick={() => setModeFilter(m)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  modeFilter === m
                    ? 'bg-white dark:bg-slate-900 text-[#1746A2] dark:text-[#FFBE3D]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search translation history..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
            No matching translation history records found.
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((item) => (
              <div key={item.id} className="p-4 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500">
                    {getLanguageByCode(item.sourceLang).name} → {getLanguageByCode(item.targetLang).name} · {item.mode}
                  </div>
                  <p className="text-sm text-slate-900 dark:text-white">{item.sourceText}</p>
                  <p className="text-sm text-[#12B886]">{item.translatedText}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    onClick={() => navigator.clipboard.writeText(item.translatedText)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                    aria-label="Copy translation"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteUserDocument('translation_history', item.id)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Delete history item"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  if (tab === 'favorites') {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Star className="w-6 h-6 text-[#FFBE3D]" />
            <span>Favorite Translations</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Quick access to your starred translations synced across your devices.
          </p>
        </div>

        {favoriteItems.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
            No favorite translations yet. Tap Favorite inside the Text Translator to save phrases here.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {favoriteItems.map((fav) => (
              <div
                key={fav.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>
                    {getLanguageByCode(fav.sourceLang).name} → {getLanguageByCode(fav.targetLang).name}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => shareContent({ title: 'VAvus Favorite', text: `${fav.sourceText}\n${fav.translatedText}` })}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      aria-label="Share"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => deleteUserDocument('favorite_translations', fav.id)}
                      className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-rose-500 cursor-pointer"
                      aria-label="Remove favorite"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-sm text-slate-900 dark:text-white">{fav.sourceText}</p>
                <p className="text-sm font-medium text-[#12B886]">{fav.translatedText}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Bell className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
          <span>Notifications</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Account updates, system announcements, and subscription notices.
        </p>
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-10 text-center text-sm text-slate-500">
          You are all caught up — no notifications right now.
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.map((n) => (
            <div key={n.id} className="p-4 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</span>
                  <span className="text-[11px] text-slate-400 capitalize">
                    · {n.category} · {n.isRead ? 'Read' : 'Unread'}
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{n.message}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {!n.isRead && (
                  <button
                    onClick={() => updateDoc(doc(db, 'notifications', n.id), { isRead: true })}
                    className="px-2.5 py-1 rounded-lg bg-[#12B886]/15 text-[#12B886] text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCheck className="w-3.5 h-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
                <button
                  onClick={() => deleteUserDocument('notifications', n.id)}
                  className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                  aria-label="Delete notification"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
