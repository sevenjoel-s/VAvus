import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Lightbulb,
  Loader2,
  Mic,
  PenTool,
  Save,
  Sparkles,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import { assistWritingAI, type WritingResponse } from '../lib/aiClient';
import { saveWritingProject } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import { downloadDocxFile, downloadPdfFile, downloadTextFile } from '../lib/exportUtils';

const WRITING_STYLES = [
  'Professional',
  'Academic',
  'Business',
  'Casual',
  'Friendly',
  'Formal',
  'Creative',
  'Persuasive',
  'Simple English',
  'Social media',
  'Email',
  'Report',
  'Letter',
];

const IMPROVEMENT_ACTIONS = [
  'Fix grammar',
  'Fix spelling',
  'Improve punctuation',
  'Improve sentence structure',
  'Make writing clearer',
  'Improve vocabulary',
  'Remove repetition',
  'Rewrite paragraphs',
  'Shorten text',
  'Expand text',
  'Improve tone',
  'Make writing more professional',
];

const GUIDED_ACTIONS = [
  'Help me start writing',
  'Suggest introductions',
  'Create an outline',
  'Suggest titles',
  'Develop paragraphs',
  'Improve conclusion',
  'Give step-by-step suggestions',
  'Explain writing mistakes',
];

interface WritingStudioScreenProps {
  initialTab: 'assistant' | 'guided';
  savedProjects: Array<{
    id: string;
    title: string;
    style: string;
    language: string;
    originalText: string;
    improvedText?: string;
  }>;
}

export const WritingStudioScreen: React.FC<WritingStudioScreenProps> = ({
  initialTab,
  savedProjects,
}) => {
  const { user, isOnline } = useAuth();
  const [tab, setTab] = useState<'assistant' | 'guided'>(initialTab);
  const [title, setTitle] = useState('Untitled Draft');
  const [language, setLanguage] = useState('en');
  const [style, setStyle] = useState('Professional');
  const [action, setAction] = useState(
    initialTab === 'guided' ? GUIDED_ACTIONS[0] : IMPROVEMENT_ACTIONS[0]
  );
  const [topic, setTopic] = useState('');
  const [originalText, setOriginalText] = useState('');
  const [result, setResult] = useState<WritingResponse | null>(null);
  const [projectId, setProjectId] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const handleRunWriting = async (overrideAction?: string) => {
    const activeAction = overrideAction || action;
    if (!originalText.trim() && !topic.trim()) {
      setError('Enter your draft text or a topic prompt first.');
      return;
    }
    if (!isOnline) {
      setError('AI Writing Assistant requires an internet connection.');
      return;
    }
    setLoading(true);
    setError('');
    setSavedNotice('');

    try {
      const res = await assistWritingAI({
        text: originalText,
        language: getLanguageByCode(language).name,
        style,
        action: activeAction,
        topic,
      });
      setResult(res);

      if (user) {
        const pid = await saveWritingProject({
          id: projectId,
          uid: user.uid,
          title: title.trim() || 'Untitled Draft',
          style,
          language,
          originalText: originalText || topic,
          improvedText: res.improvedText,
          outline: res.outline.join('\n'),
          feedback: res.stepByStepSuggestions.join('\n'),
          action: activeAction,
        });
        setProjectId(pid);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Writing assistant failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDictate = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Live browser dictation is unavailable here. You can paste text or use Voice Recorder.');
      return;
    }
    const rec = new SpeechRec() as {
      lang: string;
      onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      start: () => void;
    };
    rec.lang = getLanguageByCode(language).bcp47;
    rec.onresult = (ev) => {
      const spoken = ev.results[0]?.[0]?.transcript || '';
      if (spoken) setOriginalText((p) => (p ? `${p} ${spoken}` : spoken));
    };
    rec.start();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            {tab === 'guided' ? (
              <Lightbulb className="w-6 h-6 text-[#FFBE3D]" />
            ) : (
              <PenTool className="w-6 h-6 text-[#12B886]" />
            )}
            <span>{tab === 'guided' ? 'Guided Writing Coach' : 'AI Writing Assistant'}</span>
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Refine drafts across 13 writing styles, fix grammar, build outlines, and compare original vs. improved text side by side.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 self-start">
          <button
            onClick={() => {
              setTab('assistant');
              setAction(IMPROVEMENT_ACTIONS[0]);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'assistant' ? 'bg-white dark:bg-slate-900 text-[#1746A2] dark:text-[#FFBE3D]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Writing Assistant
          </button>
          <button
            onClick={() => {
              setTab('guided');
              setAction(GUIDED_ACTIONS[0]);
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'guided' ? 'bg-white dark:bg-slate-900 text-[#1746A2] dark:text-[#FFBE3D]' : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            Guided Writing
          </button>
        </div>
      </div>

      {/* Style, Language & Action Controls */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Project Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm"
            />
          </div>
          <LanguageSelect label="Writing Language" value={language} onChange={setLanguage} />
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Writing Style</label>
            <select
              value={style}
              onChange={(e) => setStyle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 text-sm"
            >
              {WRITING_STYLES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        {tab === 'guided' && (
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">
              Topic, Goal, or Prompt (for Guided Starters &amp; Outlines)
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Proposal email to launch multilingual customer support in Addis Ababa..."
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
            />
          </div>
        )}

        <div className="flex flex-wrap gap-1.5">
          {(tab === 'guided' ? GUIDED_ACTIONS : IMPROVEMENT_ACTIONS).map((act) => (
            <button
              key={act}
              type="button"
              onClick={() => {
                setAction(act);
                if (originalText.trim() || topic.trim()) handleRunWriting(act);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                action === act
                  ? 'bg-[#1746A2] text-white border-[#1746A2]'
                  : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-[#1746A2]'
              }`}
            >
              {act}
            </button>
          ))}
        </div>
      </div>

      {/* Side-by-Side Original vs Improved Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="font-semibold">Original Text</span>
            <span className="tabular-nums">{originalText.length} chars</span>
          </div>
          <textarea
            value={originalText}
            onChange={(e) => setOriginalText(e.target.value)}
            rows={10}
            placeholder="Write, paste, or dictate your text here..."
            className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-4 text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
          />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleDictate}
              className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" />
              <span>Dictate</span>
            </button>
            <button
              type="button"
              onClick={() => handleRunWriting()}
              disabled={loading}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#FFBE3D]" />}
              <span>{action}</span>
            </button>
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-[#12B886]">Improved Text ({style})</span>
            {result?.improvedText && (
              <button
                onClick={() => setOriginalText(result.improvedText)}
                className="text-[#1746A2] dark:text-[#FFBE3D] font-semibold hover:underline cursor-pointer"
              >
                Accept into Editor
              </button>
            )}
          </div>
          <div className="min-h-[246px] max-h-[340px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 text-sm whitespace-pre-wrap leading-relaxed">
            {result?.improvedText || 'Improved text, introductions, or expanded paragraphs will appear here side by side.'}
          </div>

          {result?.improvedText && (
            <div className="space-y-3">
              <SpeechAudioControls text={result.improvedText.slice(0, 2000)} languageCode={language} label="Listen" />
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(result.improvedText);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#12B886]" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  onClick={() => downloadDocxFile(title, title, result.improvedText)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>DOCX</span>
                </button>
                <button
                  onClick={() => downloadPdfFile(title, title, result.improvedText)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  onClick={() => downloadTextFile(title, result.improvedText)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>TXT</span>
                </button>
                {user && (
                  <button
                    onClick={async () => {
                      const pid = await saveWritingProject({
                        id: projectId,
                        uid: user.uid,
                        title,
                        style,
                        language,
                        originalText,
                        improvedText: result.improvedText,
                      });
                      setProjectId(pid);
                      setSavedNotice('Project saved to cloud.');
                    }}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#12B886] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save</span>
                  </button>
                )}
              </div>
              {savedNotice && <p className="text-xs text-[#12B886]">{savedNotice}</p>}
            </div>
          )}
        </div>
      </div>

      {/* Coaching Insights: Suggested Titles, Outline, Mistake Explanations, Step-by-Step */}
      {result && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Suggested Titles &amp; Outline
            </h3>
            {result.suggestedTitles.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs text-slate-500">Title Ideas:</div>
                {result.suggestedTitles.map((t, i) => (
                  <div key={i} className="text-sm font-medium text-[#1746A2] dark:text-[#FFBE3D]">
                    • {t}
                  </div>
                ))}
              </div>
            )}
            {result.outline.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs text-slate-500">Structured Outline:</div>
                <ul className="space-y-1 text-xs text-slate-700 dark:text-slate-300 list-disc pl-5">
                  {result.outline.map((o, i) => (
                    <li key={i}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Mistakes Explained &amp; Next Steps
            </h3>
            {result.mistakesExplained.length > 0 && (
              <div className="space-y-2.5">
                {result.mistakesExplained.map((m, i) => (
                  <div key={i} className="text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                    <div className="line-through text-rose-500">{m.original}</div>
                    <div className="font-semibold text-[#12B886]">{m.correction}</div>
                    <div className="text-slate-500 mt-0.5">{m.reason}</div>
                  </div>
                ))}
              </div>
            )}
            {result.stepByStepSuggestions.length > 0 && (
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300 list-decimal pl-5">
                {result.stepByStepSuggestions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* Saved Writing Projects */}
      {savedProjects.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Saved Writing Projects</h3>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {savedProjects.slice(0, 6).map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  setProjectId(p.id);
                  setTitle(p.title);
                  setStyle(p.style);
                  setLanguage(p.language);
                  setOriginalText(p.originalText);
                  if (p.improvedText) {
                    setResult({
                      improvedText: p.improvedText,
                      outline: [],
                      suggestedTitles: [],
                      mistakesExplained: [],
                      stepByStepSuggestions: [],
                    });
                  }
                }}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-[#1746A2] cursor-pointer space-y-1"
              >
                <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">{p.title}</div>
                <div className="text-xs text-slate-500">{p.style} · {getLanguageByCode(p.language).name}</div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
