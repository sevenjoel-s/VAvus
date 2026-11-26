import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  CloudOff,
  Download,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  OFFLINE_LANGUAGE_PACKS,
  type OfflinePackDefinition,
} from '../data/offlinePacks';
import {
  deleteOfflineDraft,
  enqueuePendingSync,
  getOfflineDrafts,
  removeOfflinePack,
  saveOfflineDraft,
  saveOfflinePack,
  type OfflineNoteDraft,
} from '../lib/offlineDb';
import { useAuth } from '../context/AuthContext';
import { makeId, updateUserSettings } from '../lib/firestoreService';

interface OfflineDownloadsScreenProps {
  downloadedPacks: OfflinePackDefinition[];
  onRefreshPacks: () => Promise<void>;
}

export const OfflineDownloadsScreen: React.FC<OfflineDownloadsScreenProps> = ({
  downloadedPacks,
  onRefreshPacks,
}) => {
  const { user, isOnline, pendingSyncCount } = useAuth();
  const [searchTerm, setSearchTerm] = useState('');
  const [drafts, setDrafts] = useState<OfflineNoteDraft[]>([]);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftLang, setDraftLang] = useState('en');

  const loadDrafts = async () => {
    const d = await getOfflineDrafts().catch(() => []);
    setDrafts(d);
  };

  useEffect(() => {
    loadDrafts();
  }, []);

  const downloadedIds = new Set(downloadedPacks.map((p) => p.id));

  const handleInstallPack = async (pack: OfflinePackDefinition) => {
    await saveOfflinePack(pack);
    await onRefreshPacks();
    if (user && isOnline) {
      const next = Array.from(new Set([...Array.from(downloadedIds), pack.id]));
      updateUserSettings(user.uid, { downloadedPacks: next }).catch(() => {});
    }
  };

  const handleRemovePack = async (packId: string) => {
    await removeOfflinePack(packId);
    await onRefreshPacks();
    if (user && isOnline) {
      const next = Array.from(downloadedIds).filter((id) => id !== packId);
      updateUserSettings(user.uid, { downloadedPacks: next }).catch(() => {});
    }
  };

  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() && !draftContent.trim()) return;
    const draftId = makeId('wp');
    const draft: OfflineNoteDraft = {
      id: draftId,
      title: draftTitle.trim() || 'Offline Draft',
      content: draftContent.trim(),
      language: draftLang,
      updatedAt: Date.now(),
    };
    await saveOfflineDraft(draft);
    if (user) {
      await enqueuePendingSync({
        id: `sync_${draftId}`,
        collectionName: 'writing_projects',
        docId: draftId,
        action: 'set',
        payload: {
          id: draftId,
          title: draft.title,
          style: 'Casual',
          language: draft.language,
          originalText: draft.content,
        },
        createdAt: Date.now(),
      });
    }
    setDraftTitle('');
    setDraftContent('');
    loadDrafts();
  };

  const offlineMatches = searchTerm.trim()
    ? downloadedPacks.flatMap((pack) =>
        pack.entries
          .filter(
            (e) =>
              e.word.toLowerCase().includes(searchTerm.toLowerCase()) ||
              e.translation.toLowerCase().includes(searchTerm.toLowerCase())
          )
          .map((e) => ({ ...e, packName: pack.name }))
      )
    : [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <CloudOff className="w-6 h-6 text-[#FFBE3D]" />
          <span>Offline Language Packs &amp; Local Workspace</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Download dictionary packs directly into browser IndexedDB storage. Cloud neural AI translation requires an internet connection; downloaded dictionaries, saved favorites, and local writing drafts remain usable offline and sync automatically when online.
        </p>
      </div>

      {/* Connectivity Summary */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <span className="font-semibold text-slate-700 dark:text-slate-200">
          Status: {isOnline ? 'Online · Cloud AI & Sync Ready' : 'Offline Mode · Local IndexedDB Active'}
        </span>
        <span className="text-slate-500 tabular-nums">
          Downloaded Packs: {downloadedPacks.length} · Pending Cloud Sync: {pendingSyncCount}
        </span>
      </div>

      {/* Offline Pack Search */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search inside your downloaded offline dictionary packs..."
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm"
          />
        </div>
        {searchTerm.trim() && (
          <div className="space-y-2">
            {offlineMatches.length === 0 ? (
              <p className="text-xs text-slate-500">
                No matches in your currently downloaded packs. Download more packs below or connect to the internet for Cloud AI search.
              </p>
            ) : (
              offlineMatches.map((m, idx) => (
                <div key={idx} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 text-sm">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {m.word} → <span className="text-[#12B886]">{m.translation}</span>
                  </div>
                  <div className="text-xs text-slate-500">
                    {m.packName} · {m.phonetic} · {m.partOfSpeech}
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">{m.definition}</p>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Available Language Packs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {OFFLINE_LANGUAGE_PACKS.map((pack) => {
          const isInstalled = downloadedIds.has(pack.id);
          return (
            <div
              key={pack.id}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-sm text-slate-900 dark:text-white">
                    {pack.name}
                  </span>
                  {isInstalled && <CheckCircle2 className="w-4 h-4 text-[#12B886]" />}
                </div>
                <div className="text-xs text-slate-500">{pack.nativeName}</div>
                <div className="text-[11px] text-slate-400 tabular-nums">
                  {pack.entries.length} core entries · {pack.sizeKb} KB · v{pack.version}
                </div>
              </div>

              {isInstalled ? (
                <button
                  onClick={() => handleRemovePack(pack.id)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove Pack</span>
                </button>
              ) : (
                <button
                  onClick={() => handleInstallPack(pack)}
                  className="w-full min-h-[40px] rounded-xl bg-[#1746A2] text-white text-xs font-semibold hover:bg-[#123882] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Pack</span>
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Offline Notes & Auto-Sync Writing Drafts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleSaveDraft} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Create Offline Note / Draft (Auto-Syncs Online)
          </h2>
          <div className="flex gap-2">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Draft title..."
              className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm"
            />
            <select
              value={draftLang}
              onChange={(e) => setDraftLang(e.target.value)}
              className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 text-xs"
            >
              <option value="en">English</option>
              <option value="am">Amharic</option>
              <option value="om">Afaan Oromo</option>
              <option value="ti">Tigrinya</option>
              <option value="ar">Arabic</option>
            </select>
          </div>
          <textarea
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            rows={4}
            placeholder="Write notes or drafts anytime — saved locally and queued for cloud sync..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
          />
          <button
            type="submit"
            className="min-h-[40px] px-4 rounded-xl bg-[#12B886] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Save Local Draft</span>
          </button>
        </form>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Local Drafts</h2>
          {drafts.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">No offline drafts saved yet.</p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[260px] overflow-y-auto">
              {drafts.map((d) => (
                <div key={d.id} className="py-2.5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{d.title}</div>
                    <p className="text-xs text-slate-500 line-clamp-2">{d.content}</p>
                  </div>
                  <button
                    onClick={async () => {
                      await deleteOfflineDraft(d.id);
                      loadDrafts();
                    }}
                    className="p-1.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Delete draft"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
