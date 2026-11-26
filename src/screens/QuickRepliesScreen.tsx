import React, { useState } from 'react';
import {
  Check,
  Copy,
  Loader2,
  MessageSquarePlus,
  Save,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import { generateQuickRepliesAI } from '../lib/aiClient';
import { deleteUserDocument, saveQuickReplyRecord } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import { shareContent } from '../lib/exportUtils';

const QUICK_REPLY_CATEGORIES = [
  'Greetings',
  'Business conversations',
  'Customer support',
  'Invitations',
  'Thank-you messages',
  'Apologies',
  'Professional responses',
  'Social media messages',
  'Email replies',
  'Everyday conversations',
];

const TONES = ['Warm & Friendly', 'Formal & Executive', 'Polite & Empathetic', 'Concise & Direct', 'Enthusiastic'];

interface QuickRepliesScreenProps {
  savedReplies: Array<{
    id: string;
    category: string;
    language: string;
    tone: string;
    purpose?: string;
    replyText: string;
    translatedReply?: string;
  }>;
}

export const QuickRepliesScreen: React.FC<QuickRepliesScreenProps> = ({ savedReplies }) => {
  const { user, isOnline } = useAuth();
  const [category, setCategory] = useState(QUICK_REPLY_CATEGORIES[0]);
  const [language, setLanguage] = useState('en');
  const [targetLanguage, setTargetLanguage] = useState('am');
  const [tone, setTone] = useState(TONES[0]);
  const [purpose, setPurpose] = useState('');
  const [context, setContext] = useState('');
  const [generated, setGenerated] = useState<Array<{ title: string; replyText: string; translatedReply: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purpose.trim()) {
      setError('Describe the message purpose (e.g., Confirm tomorrow’s 10 AM meeting).');
      return;
    }
    if (!isOnline) {
      setError('Generating new AI Quick Replies requires an internet connection. Your saved replies remain available below.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await generateQuickRepliesAI({
        category,
        language: getLanguageByCode(language).name,
        targetLanguage: getLanguageByCode(targetLanguage).name,
        tone,
        purpose: purpose.trim(),
        context: context.trim(),
      });
      setGenerated(res.replies);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate quick replies.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <MessageSquarePlus className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
          <span>Quick Replies Generator</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Generate bilingual, ready-to-send replies tailored by category, language, tone, and conversation purpose.
        </p>
      </div>

      <form onSubmit={handleGenerate} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {QUICK_REPLY_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                category === cat
                  ? 'bg-[#1746A2] text-white border-[#1746A2]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-[#1746A2]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <LanguageSelect label="Reply Language" value={language} onChange={setLanguage} />
          <LanguageSelect label="Translation Language" value={targetLanguage} onChange={setTargetLanguage} />
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Tone</label>
            <select
              value={tone}
              onChange={(e) => setTone(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm"
            >
              {TONES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Message Purpose</label>
            <input
              type="text"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              placeholder="e.g., Thank a client for their order and share delivery timing"
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Optional Incoming Message Context</label>
            <input
              type="text"
              value={context}
              onChange={(e) => setContext(e.target.value)}
              placeholder="Paste the message you are replying to..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
            />
          </div>
        </div>

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={loading}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#FFBE3D]" />}
            <span>Generate Quick Replies</span>
          </button>
        </div>
      </form>

      {/* Generated Replies */}
      {generated.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {generated.map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D]">
                  {item.title}
                </div>
                <textarea
                  value={item.replyText}
                  onChange={(e) => {
                    const copy = [...generated];
                    copy[idx] = { ...copy[idx], replyText: e.target.value };
                    setGenerated(copy);
                  }}
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 text-sm"
                />
                <div className="text-xs text-[#12B886] bg-slate-50 dark:bg-slate-950 rounded-xl p-3 border border-slate-200 dark:border-slate-800">
                  {item.translatedReply}
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <SpeechAudioControls text={item.translatedReply} languageCode={targetLanguage} label="Listen" />
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(`${item.replyText}\n\n${item.translatedReply}`);
                      setCopiedIdx(idx);
                      setTimeout(() => setCopiedIdx(null), 1600);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    {copiedIdx === idx ? <Check className="w-3.5 h-3.5 text-[#12B886]" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>Copy</span>
                  </button>
                  <button
                    onClick={() => shareContent({ title: item.title, text: `${item.replyText}\n\n${item.translatedReply}` })}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                  {user && (
                    <button
                      onClick={() =>
                        saveQuickReplyRecord({
                          uid: user.uid,
                          category,
                          language,
                          tone,
                          purpose,
                          replyText: item.replyText,
                          translatedReply: item.translatedReply,
                        })
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#12B886] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>Save</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Saved Quick Replies */}
      {savedReplies.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Saved Quick Replies</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {savedReplies.map((r) => (
              <div key={r.id} className="py-3 flex items-start justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="text-xs text-slate-500">
                    {r.category} · {r.tone} · {getLanguageByCode(r.language).name}
                  </div>
                  <p className="text-sm text-slate-900 dark:text-white">{r.replyText}</p>
                  {r.translatedReply && <p className="text-xs text-[#12B886]">{r.translatedReply}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => navigator.clipboard.writeText(r.replyText)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                    aria-label="Copy saved reply"
                  >
                    <Copy className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => deleteUserDocument('quick_replies', r.id)}
                    className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-rose-600 cursor-pointer"
                    aria-label="Delete saved reply"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
