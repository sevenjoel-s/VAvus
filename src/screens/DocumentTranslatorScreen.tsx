import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Headphones,
  Loader2,
  RotateCcw,
  Share2,
  Upload,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import {
  blobToBase64,
  extractDocumentServer,
  translateDocumentAI,
} from '../lib/aiClient';
import {
  saveDocumentRecord,
  saveDocumentTranslationRecord,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import {
  downloadDocxFile,
  downloadPdfFile,
  downloadTextFile,
  shareContent,
} from '../lib/exportUtils';

interface DocumentTranslatorScreenProps {
  sourceLang: string;
  targetLang: string;
  setSourceLang: (code: string) => void;
  setTargetLang: (code: string) => void;
  onOpenInReader: (title: string, text: string, lang: string) => void;
  savedDocuments: Array<{
    id: string;
    fileName: string;
    fileType: string;
    detectedLanguage: string;
    extractedText: string;
    wordCount: number;
  }>;
}

export const DocumentTranslatorScreen: React.FC<DocumentTranslatorScreenProps> = ({
  sourceLang,
  targetLang,
  setSourceLang,
  setTargetLang,
  onOpenInReader,
  savedDocuments,
}) => {
  const { user, subscription, isOnline } = useAuth();
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [detectedLang, setDetectedLang] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [savedDocId, setSavedDocId] = useState('');
  const [progress, setProgress] = useState(0);
  const [stageLabel, setStageLabel] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const maxMb = subscription?.maxDocSizeMb || 5;

  const handleFileUpload = async (file: File) => {
    setError('');
    setTranslatedText('');
    if (file.size > maxMb * 1024 * 1024) {
      setError(`File exceeds your current plan limit of ${maxMb} MB.`);
      return;
    }

    setBusy(true);
    setProgress(20);
    setStageLabel('Reading and extracting document content...');
    setFileName(file.name);
    setFileType(file.type || file.name.split('.').pop() || 'document');
    setFileSize(file.size);

    try {
      const base64Data = await blobToBase64(file);
      setProgress(55);
      const res = await extractDocumentServer({
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        base64Data,
      });
      setExtractedText(res.extractedText);
      setDetectedLang(res.detectedLang || 'auto');
      setProgress(100);
      setStageLabel('Extraction complete');

      if (user && res.extractedText) {
        const docId = await saveDocumentRecord({
          uid: user.uid,
          fileName: file.name,
          fileType: file.type || 'document',
          fileSize: file.size,
          detectedLanguage: res.detectedLang || 'auto',
          extractedText: res.extractedText,
        });
        setSavedDocId(docId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document extraction failed.');
      setProgress(0);
      setStageLabel('');
    } finally {
      setBusy(false);
    }
  };

  const handleTranslateDoc = async () => {
    if (!extractedText.trim()) return;
    if (!isOnline) {
      setError('Full-document translation requires an internet connection.');
      return;
    }

    setBusy(true);
    setError('');
    setProgress(25);
    setStageLabel('Translating document sections...');

    try {
      // Chunk large documents cleanly (> 18,000 chars) with progress updates
      const chunkSize = 18000;
      const chunks: string[] = [];
      for (let i = 0; i < extractedText.length; i += chunkSize) {
        chunks.push(extractedText.slice(i, i + chunkSize));
      }

      const translatedChunks: string[] = [];
      for (let i = 0; i < chunks.length; i++) {
        setStageLabel(`Translating section ${i + 1} of ${chunks.length}...`);
        const res = await translateDocumentAI({
          text: chunks[i],
          sourceLang: sourceLang === 'auto' ? 'auto' : getLanguageByCode(sourceLang).name,
          targetLang: getLanguageByCode(targetLang).name,
        });
        translatedChunks.push(res.translatedText);
        if (i === 0 && res.detectedLang) setDetectedLang(res.detectedLang);
        setProgress(25 + Math.round(((i + 1) / chunks.length) * 75));
      }

      const finalOutput = translatedChunks.join('\n\n');
      setTranslatedText(finalOutput);
      setStageLabel('Document translated');

      if (user) {
        await saveDocumentTranslationRecord({
          uid: user.uid,
          documentId: savedDocId || `doc_${Date.now()}`,
          fileName: fileName || 'Untitled Document',
          sourceLang,
          targetLang,
          translatedText: finalOutput,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Document translation failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileText className="w-6 h-6 text-[#12B886]" />
          <span>Document Import &amp; Translation</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Import PDF, DOCX, DOC, TXT, RTF, or scanned images (up to {maxMb} MB). Preserves headings, paragraphs, and markdown tables; complex binary print layouts are normalized to clean structured text.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <LanguageSelect label="Source Language" value={sourceLang} onChange={setSourceLang} includeAuto />
        <LanguageSelect label="Target Language" value={targetLang} onChange={setTargetLang} />
      </div>

      {/* Upload Dropzone & Progress */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center cursor-pointer hover:border-[#1746A2] transition-colors">
          <input
            type="file"
            accept=".pdf,.doc,.docx,.txt,.rtf,image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) handleFileUpload(f);
            }}
          />
          <Upload className="w-8 h-8 mx-auto text-[#1746A2] dark:text-[#FFBE3D] mb-2" />
          <div className="text-sm font-semibold text-slate-900 dark:text-white">
            {fileName ? `Loaded: ${fileName} (${Math.max(1, Math.round(fileSize / 1024))} KB)` : 'Select a Document to Import'}
          </div>
          <p className="text-xs text-slate-500 mt-1">PDF, DOCX, DOC, TXT, RTF, PNG, JPEG, WEBP</p>
        </label>

        {(busy || progress > 0) && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span className="flex items-center gap-1.5">
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1746A2]" /> : <CheckCircle2 className="w-3.5 h-3.5 text-[#12B886]" />}
                <span>{stageLabel}</span>
              </span>
              <span className="tabular-nums">{progress}%</span>
            </div>
            <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-[#12B886] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 p-3 flex items-center justify-between gap-3 text-xs text-rose-700 dark:text-rose-300">
            <span>{error}</span>
            {extractedText && (
              <button
                onClick={handleTranslateDoc}
                className="inline-flex items-center gap-1 font-semibold underline cursor-pointer shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Retry
              </button>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-slate-500 dark:text-slate-400">
            {detectedLang ? `Detected Language: ${detectedLang}` : 'Upload a file or pick a saved document below'}
          </div>
          <button
            type="button"
            onClick={handleTranslateDoc}
            disabled={busy || !extractedText.trim()}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
          >
            {busy && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Translate Full Document</span>
          </button>
        </div>
      </div>

      {/* Document Side-by-Side Preview */}
      {(extractedText || translatedText) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">Extracted Source Text</span>
              <button
                onClick={() => onOpenInReader(fileName || 'Document', extractedText, sourceLang === 'auto' ? 'en' : sourceLang)}
                className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" />
                Open in AI Reader
              </button>
            </div>
            <textarea
              value={extractedText}
              onChange={(e) => setExtractedText(e.target.value)}
              rows={12}
              className="w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-sm leading-relaxed"
            />
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#12B886]">
                Translated Document ({getLanguageByCode(targetLang).name})
              </span>
              {translatedText && (
                <button
                  onClick={() => onOpenInReader(`${fileName || 'Document'} (${targetLang})`, translatedText, targetLang)}
                  className="text-xs font-semibold text-[#1746A2] dark:text-[#FFBE3D] inline-flex items-center gap-1 hover:underline cursor-pointer"
                >
                  <Headphones className="w-3.5 h-3.5" />
                  Read Aloud
                </button>
              )}
            </div>
            <div className="h-[268px] overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-3.5 text-sm whitespace-pre-wrap leading-relaxed">
              {translatedText || 'Click "Translate Full Document" to generate the translated document.'}
            </div>

            {translatedText && (
              <div className="space-y-3">
                <SpeechAudioControls text={translatedText.slice(0, 2000)} languageCode={targetLang} label="Listen Preview" />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => downloadDocxFile(fileName || 'vavus-document', fileName || 'Translated Document', translatedText)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export DOCX</span>
                  </button>
                  <button
                    onClick={() => downloadPdfFile(fileName || 'vavus-document', fileName || 'Translated Document', translatedText)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>
                  <button
                    onClick={() => downloadTextFile(fileName || 'vavus-document', translatedText)}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export TXT</span>
                  </button>
                  <button
                    onClick={() => shareContent({ title: fileName || 'VAvus Document', text: translatedText })}
                    className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Saved Documents Library */}
      {savedDocuments.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Saved Documents
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {savedDocuments.slice(0, 6).map((d) => (
              <div key={d.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{d.fileName}</div>
                  <div className="text-xs text-slate-500 tabular-nums">
                    {d.wordCount} words · {d.detectedLanguage}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => {
                      setFileName(d.fileName);
                      setExtractedText(d.extractedText);
                      setSavedDocId(d.id);
                      setDetectedLang(d.detectedLanguage);
                    }}
                    className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium cursor-pointer"
                  >
                    Load
                  </button>
                  <button
                    onClick={() => onOpenInReader(d.fileName, d.extractedText, d.detectedLanguage || 'en')}
                    className="px-3 py-1.5 rounded-lg bg-[#12B886] text-white text-xs font-medium cursor-pointer"
                  >
                    Read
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
