import React, { useState } from 'react';
import { Camera, Check, Copy, Image as ImageIcon, Loader2, Upload } from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import { blobToBase64, ocrTranslateAI } from '../lib/aiClient';
import { saveTranslationRecord } from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';

interface ImageTranslatorScreenProps {
  sourceLang: string;
  targetLang: string;
  setSourceLang: (code: string) => void;
  setTargetLang: (code: string) => void;
}

export const ImageTranslatorScreen: React.FC<ImageTranslatorScreenProps> = ({
  sourceLang,
  targetLang,
  setSourceLang,
  setTargetLang,
}) => {
  const { user, isOnline } = useAuth();
  const [previewUrl, setPreviewUrl] = useState('');
  const [mimeType, setMimeType] = useState('image/jpeg');
  const [base64Data, setBase64Data] = useState('');
  const [loading, setLoading] = useState(false);
  const [detectedLang, setDetectedLang] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  const handleFile = async (file: File) => {
    setError('');
    if (!['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(file.type)) {
      setError('Please select a PNG, JPEG, WEBP, or GIF image.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Image size must be under 10 MB.');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    setMimeType(file.type);
    const b64 = await blobToBase64(file);
    setBase64Data(b64);
  };

  const handleRunOCR = async () => {
    if (!base64Data) return;
    if (!isOnline) {
      setError('Cloud OCR requires an internet connection.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await ocrTranslateAI({
        base64Data,
        mimeType,
        targetLang: getLanguageByCode(targetLang).name,
        sourceLang: sourceLang === 'auto' ? 'auto' : getLanguageByCode(sourceLang).name,
      });
      setDetectedLang(res.detectedLang);
      setExtractedText(res.extractedText);
      setTranslatedText(res.translatedText);

      if (user && res.extractedText) {
        await saveTranslationRecord({
          uid: user.uid,
          sourceLang,
          targetLang,
          detectedLang: res.detectedLang,
          sourceText: res.extractedText,
          translatedText: res.translatedText,
          style: 'neutral',
          mode: 'image',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OCR processing failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Camera className="w-6 h-6 text-[#FFBE3D]" />
          <span>Image &amp; OCR Translator</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Extract text from photos, street signs, menus, or scanned pages and translate instantly.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <LanguageSelect label="Expected Source Language" value={sourceLang} onChange={setSourceLang} includeAuto />
        <LanguageSelect label="Target Language" value={targetLang} onChange={setTargetLang} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload / Preview */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <label className="block border-2 border-dashed border-slate-300 dark:border-slate-700 rounded-2xl p-6 text-center cursor-pointer hover:border-[#1746A2] transition-colors">
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleFile(f);
              }}
            />
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Uploaded OCR preview"
                referrerPolicy="no-referrer"
                className="max-h-72 mx-auto rounded-xl object-contain"
              />
            ) : (
              <div className="space-y-2 py-8">
                <ImageIcon className="w-10 h-10 mx-auto text-slate-400" />
                <div className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                  Upload or Capture an Image
                </div>
                <p className="text-xs text-slate-500">PNG, JPEG, WEBP, or GIF up to 10 MB</p>
              </div>
            )}
          </label>

          <div className="flex items-center justify-between gap-3">
            <label className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
              <Upload className="w-4 h-4" />
              <span>Choose Image</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
            </label>

            <button
              type="button"
              onClick={handleRunOCR}
              disabled={loading || !base64Data}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#1746A2] text-white text-sm font-semibold hover:bg-[#123882] disabled:opacity-50 inline-flex items-center gap-2 cursor-pointer"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Extract &amp; Translate</span>
            </button>
          </div>
          {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
        </div>

        {/* Extracted & Translated Output */}
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Extracted Text {detectedLang ? `(${detectedLang})` : ''}
            </div>
            <div className="min-h-[100px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 text-sm whitespace-pre-wrap text-slate-800 dark:text-slate-200">
              {extractedText || 'Extracted text from your image will appear here.'}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold text-[#12B886]">
              Translated Text ({getLanguageByCode(targetLang).name})
            </div>
            <div className="min-h-[120px] rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 text-sm whitespace-pre-wrap text-slate-900 dark:text-white">
              {translatedText || 'Translated output will appear here.'}
            </div>
          </div>

          {translatedText && (
            <div className="space-y-3">
              <SpeechAudioControls text={translatedText} languageCode={targetLang} label="Read Translation" />
              <button
                onClick={() => {
                  navigator.clipboard.writeText(translatedText);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-[#12B886]" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Translation'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
