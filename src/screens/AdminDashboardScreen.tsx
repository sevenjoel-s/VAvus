import React, { useEffect, useState } from 'react';
import {
  Activity,
  BookOpen,
  DollarSign,
  Loader2,
  MessageSquare,
  Send,
  ShieldCheck,
  Users,
} from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { useAuth } from '../context/AuthContext';
import { makeId } from '../lib/firestoreService';

export const AdminDashboardScreen: React.FC = () => {
  const { isAdmin, systemConfig } = useAuth();
  const [usersList, setUsersList] = useState<Array<{ uid: string; displayName: string; role: string; plan: string; status: string }>>([]);
  const [usageLogs, setUsageLogs] = useState<Array<{ id: string; feature: string; model: string; status: string; tokensEstimate: number; latencyMs: number; errorMessage?: string }>>([]);
  const [supportTickets, setSupportTickets] = useState<Array<{ id: string; email: string; subject: string; message: string; status: string; adminReply?: string }>>([]);
  const [dictEntries, setDictEntries] = useState<Array<{ id: string; word: string; language: string; targetLanguage: string; translation: string }>>([]);
  const [health, setHealth] = useState<{ status: string; provider: string; aiConfigured: boolean; paymentsConfigured: boolean } | null>(null);

  const [monthlyPrice, setMonthlyPrice] = useState(systemConfig.monthlyPriceUsd);
  const [yearlyPrice, setYearlyPrice] = useState(systemConfig.yearlyPriceUsd);
  const [freeLimit, setFreeLimit] = useState(systemConfig.freeDailyLimit);
  const [premiumLimit, setPremiumLimit] = useState(systemConfig.premiumDailyLimit);
  const [aiProvider, setAiProvider] = useState(systemConfig.defaultAiProvider);

  const [newWord, setNewWord] = useState('');
  const [newWordLang, setNewWordLang] = useState('Amharic');
  const [newWordTranslation, setNewWordTranslation] = useState('');
  const [newWordDef, setNewWordDef] = useState('');

  const [notifUserId, setNotifUserId] = useState('');
  const [notifTitle, setNotifTitle] = useState('');
  const [notifMsg, setNotifMsg] = useState('');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setMonthlyPrice(systemConfig.monthlyPriceUsd);
    setYearlyPrice(systemConfig.yearlyPriceUsd);
    setFreeLimit(systemConfig.freeDailyLimit);
    setPremiumLimit(systemConfig.premiumDailyLimit);
    setAiProvider(systemConfig.defaultAiProvider);
  }, [systemConfig]);

  useEffect(() => {
    if (!isAdmin) return;
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => {});

    const unsubs: (() => void)[] = [];
    unsubs.push(
      onSnapshot(query(collection(db, 'users'), limit(50)), (snap) => {
        setUsersList(snap.docs.map((d) => d.data() as typeof usersList[number]));
      })
    );
    unsubs.push(
      onSnapshot(query(collection(db, 'usage_logs'), orderBy('createdAt', 'desc'), limit(40)), (snap) => {
        setUsageLogs(snap.docs.map((d) => d.data() as typeof usageLogs[number]));
      })
    );
    unsubs.push(
      onSnapshot(query(collection(db, 'support_messages'), orderBy('createdAt', 'desc'), limit(30)), (snap) => {
        setSupportTickets(snap.docs.map((d) => d.data() as typeof supportTickets[number]));
      })
    );
    unsubs.push(
      onSnapshot(query(collection(db, 'dictionary_entries'), limit(30)), (snap) => {
        setDictEntries(snap.docs.map((d) => d.data() as typeof dictEntries[number]));
      })
    );
    return () => unsubs.forEach((u) => u());
  }, [isAdmin]);

  if (!isAdmin) {
    return (
      <div className="rounded-2xl border border-rose-200 dark:border-rose-900 bg-white dark:bg-slate-900 p-8 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 text-rose-500 mx-auto" />
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">Administrator Access Required</h1>
        <p className="text-sm text-slate-500">
          Only verified authorized administrators can access user management, billing controls, and system logs.
        </p>
      </div>
    );
  }

  const errorCount = usageLogs.filter((l) => l.status === 'error').length;
  const totalTokens = usageLogs.reduce((acc, l) => acc + (l.tokensEstimate || 0), 0);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice('');
    try {
      await setDoc(doc(db, 'system_config', 'global'), {
        ...systemConfig,
        id: 'global',
        monthlyPriceUsd: Number(monthlyPrice),
        yearlyPriceUsd: Number(yearlyPrice),
        freeDailyLimit: Number(freeLimit),
        premiumDailyLimit: Number(premiumLimit),
        defaultAiProvider: aiProvider,
        updatedAt: serverTimestamp(),
      });
      setNotice('System pricing, quotas, and AI provider settings saved.');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateUserPlan = async (uid: string, plan: 'free' | 'premium_monthly' | 'premium_yearly') => {
    await updateDoc(doc(db, 'users', uid), { plan, updatedAt: serverTimestamp() });
    await updateDoc(doc(db, 'subscriptions', uid), {
      plan,
      status: 'active',
      priceUsd: plan === 'free' ? 0 : plan === 'premium_monthly' ? monthlyPrice : yearlyPrice,
      billingCycle: plan === 'free' ? 'none' : plan === 'premium_monthly' ? 'monthly' : 'yearly',
      dailyTranslationLimit: plan === 'free' ? freeLimit : premiumLimit,
      maxDocSizeMb: plan === 'free' ? systemConfig.freeMaxDocMb : systemConfig.premiumMaxDocMb,
      updatedAt: serverTimestamp(),
    });
    setNotice(`Updated subscription for user ${uid.slice(0, 8)} to ${plan}.`);
  };

  const handleAddDictionaryEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWord.trim() || !newWordTranslation.trim()) return;
    const id = makeId('dict');
    await setDoc(doc(db, 'dictionary_entries', id), {
      id,
      word: newWord.trim(),
      language: newWordLang,
      targetLanguage: 'English',
      definition: newWordDef.trim() || newWordTranslation.trim(),
      translation: newWordTranslation.trim(),
      isWordOfTheDay: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    setNewWord('');
    setNewWordTranslation('');
    setNewWordDef('');
    setNotice('Curated dictionary entry published.');
  };

  const handleReplySupport = async (id: string) => {
    const reply = replyMap[id];
    if (!reply?.trim()) return;
    await updateDoc(doc(db, 'support_messages', id), {
      status: 'resolved',
      adminReply: reply.trim(),
      updatedAt: serverTimestamp(),
    });
    setNotice('Support ticket marked resolved.');
  };

  const handleSendNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifUserId.trim() || !notifTitle.trim() || !notifMsg.trim()) return;
    const id = makeId('notif');
    await setDoc(doc(db, 'notifications', id), {
      id,
      userId: notifUserId.trim(),
      title: notifTitle.trim(),
      message: notifMsg.trim(),
      category: 'admin',
      isRead: false,
      createdAt: serverTimestamp(),
    });
    setNotifTitle('');
    setNotifMsg('');
    setNotice('Admin notification dispatched.');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <ShieldCheck className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
          <span>VAvus Administration Console</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Manage users, subscriptions, AI provider configuration, dictionary content, support requests, and system health.
        </p>
      </div>

      {notice && (
        <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3 text-xs font-medium text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      {/* Real Operational Summary Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#1746A2]" />
            <span>Registered Users</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {usersList.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500 flex items-center gap-1.5">
            <Activity className="w-3.5 h-3.5 text-[#12B886]" />
            <span>Logged AI Requests</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {usageLogs.length}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">API Errors / Token Est.</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white mt-1 tabular-nums">
            {errorCount} / {totalTokens.toLocaleString()}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <div className="text-xs text-slate-500">System Health</div>
          <div className="text-sm font-semibold text-[#12B886] mt-2">
            {health ? `AI: ${health.aiConfigured ? 'Ready' : 'Key Needed'} · Stripe: ${health.paymentsConfigured ? 'Ready' : 'Unset'}` : 'Checking...'}
          </div>
        </div>
      </div>

      {/* Pricing, Limits & AI Provider Configuration */}
      <form onSubmit={handleSaveConfig} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <DollarSign className="w-4 h-4 text-[#FFBE3D]" />
          <span>Pricing, Quotas &amp; AI Provider Settings</span>
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs text-slate-500 mb-1">Monthly Price (USD)</label>
            <input type="number" min={0} value={monthlyPrice} onChange={(e) => setMonthlyPrice(Number(e.target.value))} className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Yearly Price (USD)</label>
            <input type="number" min={0} value={yearlyPrice} onChange={(e) => setYearlyPrice(Number(e.target.value))} className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Free Daily Limit</label>
            <input type="number" min={0} value={freeLimit} onChange={(e) => setFreeLimit(Number(e.target.value))} className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">Premium Daily Limit</label>
            <input type="number" min={0} value={premiumLimit} onChange={(e) => setPremiumLimit(Number(e.target.value))} className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-sm tabular-nums" />
          </div>
          <div>
            <label className="block text-xs text-slate-500 mb-1">AI Provider</label>
            <select value={aiProvider} onChange={(e) => setAiProvider(e.target.value)} className="w-full min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-sm">
              <option value="gemini">Google Gemini AI</option>
            </select>
          </div>
        </div>
        <button type="submit" disabled={saving} className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer">
          {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
          <span>Save System Config</span>
        </button>
      </form>

      {/* Users & Subscriptions Table */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 overflow-x-auto">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Registered Users &amp; Subscriptions</h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <th className="py-2 pr-4">User</th>
              <th className="py-2 pr-4">UID</th>
              <th className="py-2 pr-4">Status</th>
              <th className="py-2 pr-4">Plan</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {usersList.map((u) => (
              <tr key={u.uid}>
                <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">{u.displayName}</td>
                <td className="py-2.5 pr-4 font-mono text-slate-500">{u.uid.slice(0, 12)}...</td>
                <td className="py-2.5 pr-4 capitalize">{u.status}</td>
                <td className="py-2.5 pr-4">{u.plan}</td>
                <td className="py-2.5">
                  <select
                    value={u.plan}
                    onChange={(e) => handleUpdateUserPlan(u.uid, e.target.value as 'free' | 'premium_monthly' | 'premium_yearly')}
                    className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs"
                  >
                    <option value="free">free</option>
                    <option value="premium_monthly">premium_monthly</option>
                    <option value="premium_yearly">premium_yearly</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Dictionary Content Manager & Notification Dispatcher */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <form onSubmit={handleAddDictionaryEntry} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-[#12B886]" />
            <span>Curated Dictionary Manager ({dictEntries.length} entries)</span>
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input type="text" value={newWord} onChange={(e) => setNewWord(e.target.value)} placeholder="Word" className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs" />
            <input type="text" value={newWordLang} onChange={(e) => setNewWordLang(e.target.value)} placeholder="Language" className="min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs" />
          </div>
          <input type="text" value={newWordTranslation} onChange={(e) => setNewWordTranslation(e.target.value)} placeholder="English translation" className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs" />
          <input type="text" value={newWordDef} onChange={(e) => setNewWordDef(e.target.value)} placeholder="Definition" className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#12B886] text-white text-xs font-semibold cursor-pointer">
            Publish Entry
          </button>
        </form>

        <form onSubmit={handleSendNotification} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-[#1746A2]" />
            <span>Send User Notification</span>
          </h2>
          <select
            value={notifUserId}
            onChange={(e) => setNotifUserId(e.target.value)}
            className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
          >
            <option value="">Select target user...</option>
            {usersList.map((u) => (
              <option key={u.uid} value={u.uid}>
                {u.displayName} ({u.uid.slice(0, 8)})
              </option>
            ))}
          </select>
          <input type="text" value={notifTitle} onChange={(e) => setNotifTitle(e.target.value)} placeholder="Notification title" className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs" />
          <input type="text" value={notifMsg} onChange={(e) => setNotifMsg(e.target.value)} placeholder="Message content" className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs" />
          <button type="submit" className="px-4 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold cursor-pointer">
            Send Notification
          </button>
        </form>
      </div>

      {/* Support Tickets & Usage Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <MessageSquare className="w-4 h-4 text-[#FFBE3D]" />
            <span>Support Requests</span>
          </h2>
          {supportTickets.length === 0 ? (
            <p className="text-xs text-slate-500">No support requests submitted.</p>
          ) : (
            <div className="space-y-3 max-h-[300px] overflow-y-auto">
              {supportTickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-2 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    {t.subject} · <span className="text-[#12B886]">{t.status}</span>
                  </div>
                  <div className="text-slate-500">{t.email}</div>
                  <p className="text-slate-700 dark:text-slate-300">{t.message}</p>
                  {t.status !== 'resolved' && (
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={replyMap[t.id] || ''}
                        onChange={(e) => setReplyMap((m) => ({ ...m, [t.id]: e.target.value }))}
                        placeholder="Write admin reply..."
                        className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5"
                      />
                      <button
                        onClick={() => handleReplySupport(t.id)}
                        className="px-3 py-1.5 rounded-lg bg-[#12B886] text-white font-semibold cursor-pointer"
                      >
                        Resolve
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Recent AI Usage &amp; Error Logs</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[300px] overflow-y-auto text-xs">
            {usageLogs.map((l) => (
              <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-semibold text-slate-900 dark:text-white">{l.feature}</span>
                  <span className="text-slate-400 ml-2">{l.model}</span>
                  {l.errorMessage && <div className="text-rose-500 truncate">{l.errorMessage}</div>}
                </div>
                <div className="text-right shrink-0 tabular-nums">
                  <span className={l.status === 'error' ? 'text-rose-600' : 'text-[#12B886]'}>{l.status}</span>
                  <span className="text-slate-400 ml-2">{l.latencyMs}ms</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
