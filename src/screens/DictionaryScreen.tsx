import React, { useState } from 'react';
import {
  BookOpen,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import { lookupDictionaryAI, type DictionaryResponse } from '../lib/aiClient';
import {
  deleteUserDocument,
  saveVocabularyList,
  saveVocabularyWord,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import type { OfflinePackDefinition } from '../data/offlinePacks';

interface DictionaryScreenProps {
  sourceLang: string;
  targetLang: string;
  setSourceLang: (code: string) => void;
  setTargetLang: (code: string) => void;
  vocabularyWords: Array<{
    id: string;
    word: string;
    language: string;
    targetLanguage: string;
    translation: string;
    phonetic?: string;
    definition?: string;
    isFavorite: boolean;
  }>;
  vocabularyLists: Array<{
    id: string;
    title: string;
    language: string;
  }>;
  downloadedPacks: OfflinePackDefinition[];
}

export const DictionaryScreen: React.FC<DictionaryScreenProps> = ({
  sourceLang,
  targetLang,
  setSourceLang,
  setTargetLang,
  vocabularyWords,
  vocabularyLists,
  downloadedPacks,
}) => {
  const { user, isOnline } = useAuth();
  const [queryWord, setQueryWord] = useState('');
  const [entry, setEntry] = useState<DictionaryResponse | null>(null);
  const [recentWords, setRecentWords] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [newListTitle, setNewListTitle] = useState('');
  const [selectedListId, setSelectedListId] = useState('default');
  const [savedNotice, setSavedNotice] = useState('');

  const wordOfTheDay = {
    word: 'ሰላም (Selam)',
    language: 'Amharic',
    phonetic: '/səˈlɑːm/',
    meaning: 'Peace, greeting, well-being, and harmony.',
    example: 'ሰላም ለዓለም — Peace to the world.',
  };

  const handleSearch = async (overrideWord?: string) => {
    const term = (overrideWord ?? queryWord).trim();
    if (!term) return;
    setError('');
    setSavedNotice('');

    // Check downloaded offline packs first if offline
    if (!isOnline) {
      const lower = term.toLowerCase();
      for (const pack of downloadedPacks) {
        const hit = pack.entries.find(
          (e) =>
            e.word.toLowerCase().includes(lower) ||
            e.translation.toLowerCase().includes(lower)
        );
        if (hit) {
          setEntry({
            word: hit.word,
            language: pack.name,
            targetLanguage: 'English',
            phonetic: hit.phonetic,
            partOfSpeech: hit.partOfSpeech,
            definition: hit.definition,
            translation: hit.translation,
            synonyms: [],
            antonyms: [],
            examples: [hit.example],
            grammarNotes: `Served from downloaded offline ${pack.name} dictionary pack.`,
            relatedWords: [],
          });
          return;
        }
      }
      setError('Word not found in your downloaded offline packs. Connect to the internet for full AI Dictionary lookup.');
      return;
    }

    setLoading(true);
    try {
      const res = await lookupDictionaryAI({
        word: term,
        sourceLang: sourceLang === 'auto' ? 'auto' : getLanguageByCode(sourceLang).name,
        targetLang: getLanguageByCode(targetLang).name,
      });
      setEntry(res);
      setRecentWords((prev) => [term, ...prev.filter((w) => w !== term)].slice(0, 8));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Dictionary lookup failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToNotebook = async () => {
    if (!user || !entry) return;
    await saveVocabularyWord({
      uid: user.uid,
      listId: selectedListId,
      word: entry.word,
      language: entry.language,
      targetLanguage: entry.targetLanguage,
      translation: entry.translation,
      phonetic: entry.phonetic,
      partOfSpeech: entry.partOfSpeech,
      definition: entry.definition,
      isFavorite: true,
    });
    setSavedNotice(`Saved "${entry.word}" to your vocabulary notebook.`);
  };

  const handleCreateList = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newListTitle.trim()) return;
    const id = await saveVocabularyList({
      uid: user.uid,
      title: newListTitle.trim(),
      description: 'Personal vocabulary collection',
      language: targetLang,
    });
    setSelectedListId(id);
    setNewListTitle('');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <BookOpen className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
          <span>Multilingual AI Dictionary &amp; Notebook</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Definitions, phonetics, audio pronunciation, synonyms, grammar notes, and offline pack lookups.
        </p>
      </div>

      {/* Search Bar */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <LanguageSelect label="Word Language" value={sourceLang} onChange={setSourceLang} includeAuto />
          <LanguageSelect label="Definition & Translation Language" value={targetLang} onChange={setTargetLang} />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSearch();
          }}
          className="flex gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryWord}
              onChange={(e) => setQueryWord(e.target.value)}
              placeholder="Search any word or phrase (e.g., ሰላም, Galatoomi, resilient)..."
              className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-sm focus:outline-none focus:ring-2 focus:ring-[#1746A2]"
            />
          </div>
          <button
            type="submit"
            disabled={loading || !queryWord.trim()}
            className="min-h-[46px] px-5 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4 text-[#FFBE3D]" />}
            <span>Look Up</span>
          </button>
        </form>

        {recentWords.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-slate-400">Recent:</span>
            {recentWords.map((w) => (
              <button
                key={w}
                onClick={() => {
                  setQueryWord(w);
                  handleSearch(w);
                }}
                className="text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
              >
                {w}
              </button>
            ))}
          </div>
        )}
        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>

      {/* Main Dictionary Result OR Word of the Day */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          {entry ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <div className="text-xs text-slate-500">
                    {entry.language} → {entry.targetLanguage} · {entry.partOfSpeech}
                  </div>
                  <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white mt-1">
                    {entry.word}
                  </h2>
                  <p className="text-sm font-mono text-slate-500 mt-0.5">{entry.phonetic}</p>
                </div>
                <button
                  onClick={handleSaveToNotebook}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-[#FFBE3D] text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  <Star className="w-4 h-4" />
                  <span>Save to Notebook</span>
                </button>
              </div>

              {savedNotice && <p className="text-xs font-medium text-[#12B886]">{savedNotice}</p>}

              <SpeechAudioControls text={entry.word} languageCode={sourceLang === 'auto' ? 'en' : sourceLang} label="Pronounce" />

              <div className="space-y-2">
                <div className="text-xs font-semibold text-[#12B886]">Translation &amp; Definition</div>
                <p className="text-lg font-semibold text-slate-900 dark:text-white">{entry.translation}</p>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{entry.definition}</p>
              </div>

              {entry.examples.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-500">Example Sentences</div>
                  <ul className="space-y-1.5 text-sm text-slate-700 dark:text-slate-300 list-disc pl-5">
                    {entry.examples.map((ex, i) => (
                      <li key={i}>{ex}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Synonyms: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {entry.synonyms.length ? entry.synonyms.join(', ') : 'None listed'}
                  </span>
                </div>
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Antonyms: </span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {entry.antonyms.length ? entry.antonyms.join(', ') : 'None listed'}
                  </span>
                </div>
              </div>

              {entry.grammarNotes && (
                <div className="text-xs text-slate-600 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">Grammar &amp; Usage: </span>
                  {entry.grammarNotes}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-4">
              <div className="text-xs font-semibold text-[#12B886]">Word of the Day</div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {wordOfTheDay.word}
              </h2>
              <p className="text-xs font-mono text-slate-500">
                {wordOfTheDay.language} · {wordOfTheDay.phonetic}
              </p>
              <p className="text-sm text-slate-700 dark:text-slate-300">{wordOfTheDay.meaning}</p>
              <p className="text-sm text-slate-600 dark:text-slate-400 italic">{wordOfTheDay.example}</p>
              <button
                onClick={() => {
                  setQueryWord('ሰላም');
                  handleSearch('ሰላም');
                }}
                className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] hover:underline cursor-pointer"
              >
                Explore full dictionary entry
              </button>
            </div>
          )}
        </div>

        {/* Personal Vocabulary Notebook */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Personal Vocabulary Notebook
          </h3>

          <form onSubmit={handleCreateList} className="flex gap-2">
            <input
              type="text"
              value={newListTitle}
              onChange={(e) => setNewListTitle(e.target.value)}
              placeholder="New notebook name..."
              className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 text-xs"
            />
            <button
              type="submit"
              className="min-h-[38px] px-3 rounded-xl bg-[#12B886] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>

          {vocabularyLists.length > 0 && (
            <select
              value={selectedListId}
              onChange={(e) => setSelectedListId(e.target.value)}
              className="w-full min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 text-xs"
            >
              <option value="default">Default Notebook</option>
              {vocabularyLists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.title}
                </option>
              ))}
            </select>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[360px] overflow-y-auto">
            {vocabularyWords.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                No saved words yet. Search a word and click Save to Notebook.
              </p>
            ) : (
              vocabularyWords.map((w) => (
                <div key={w.id} className="py-2.5 flex items-start justify-between gap-2">
                  <button
                    onClick={() => {
                      setQueryWord(w.word);
                      handleSearch(w.word);
                    }}
                    className="text-left min-w-0 cursor-pointer"
                  >
                    <div className="text-sm font-medium text-slate-900 dark:text-white truncate">
                      {w.word}
                    </div>
                    <div className="text-xs text-[#12B886] truncate">{w.translation}</div>
                  </button>
                  <button
                    onClick={() => deleteUserDocument('vocabulary_words', w.id)}
                    aria-label="Remove word"
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
