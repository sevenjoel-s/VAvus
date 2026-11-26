import React, { useRef, useState } from 'react';
import {
  Download,
  FileAudio,
  Loader2,
  Mic,
  Share2,
  Square,
  Trash2,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { blobToBase64, transcribeAudioAI, translateWithAI } from '../lib/aiClient';
import {
  deleteUserDocument,
  saveVoiceRecordingRecord,
  saveVoiceTranscriptionRecord,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import { shareContent } from '../lib/exportUtils';

interface VoiceRecorderScreenProps {
  recordings: Array<{
    id: string;
    title: string;
    language: string;
    durationSeconds: number;
    mimeType: string;
    audioBase64?: string;
  }>;
  transcriptions: Array<{
    id: string;
    recordingId: string;
    transcript: string;
    translatedTranscript?: string;
    targetLanguage?: string;
  }>;
}

export const VoiceRecorderScreen: React.FC<VoiceRecorderScreenProps> = ({
  recordings,
  transcriptions,
}) => {
  const { user, isOnline } = useAuth();
  const [title, setTitle] = useState('Voice Note');
  const [language, setLanguage] = useState('en');
  const [targetLanguage, setTargetLanguage] = useState('am');
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const startRef = useRef(0);

  const startRecording = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      mediaRecorderRef.current = rec;
      chunksRef.current = [];
      startRef.current = Date.now();
      setSeconds(0);

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        const duration = Math.max(1, Math.round((Date.now() - startRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: rec.mimeType || 'audio/webm' });
        const base64 = await blobToBase64(blob);

        if (user) {
          await saveVoiceRecordingRecord({
            uid: user.uid,
            title: title.trim() || `Recording ${new Date().toLocaleTimeString()}`,
            language,
            durationSeconds: duration,
            mimeType: (blob.type || 'audio/webm').split(';')[0],
            audioBase64: base64.length <= 680000 ? base64 : undefined,
          });
        }
      };

      rec.start();
      setIsRecording(true);
      timerRef.current = window.setInterval(() => setSeconds((s) => s + 1), 1000);
    } catch (err) {
      setError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Please allow microphone access to record audio.'
          : err instanceof Error
          ? err.message
          : 'Unable to start recording.'
      );
    }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleTranscribeAndTranslate = async (rec: VoiceRecorderScreenProps['recordings'][number]) => {
    if (!rec.audioBase64) {
      setError('Audio payload was too large to persist in Firestore (> 500 KB). Keep recordings concise to save & transcribe in cloud.');
      return;
    }
    if (!isOnline) {
      setError('Transcribing saved recordings requires an internet connection.');
      return;
    }
    setBusyId(rec.id);
    setError('');
    try {
      const stt = await transcribeAudioAI({
        base64Audio: rec.audioBase64,
        mimeType: rec.mimeType,
        languageHint: getLanguageByCode(rec.language).name,
      });
      const tr = await translateWithAI({
        text: stt.transcript,
        sourceLang: getLanguageByCode(rec.language).name,
        targetLang: getLanguageByCode(targetLanguage).name,
        style: 'neutral',
      });
      if (user) {
        await saveVoiceTranscriptionRecord({
          uid: user.uid,
          recordingId: rec.id,
          language: rec.language,
          targetLanguage,
          transcript: stt.transcript,
          translatedTranscript: tr.translatedText,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transcription failed.');
    } finally {
      setBusyId('');
    }
  };

  const downloadAudio = (rec: VoiceRecorderScreenProps['recordings'][number]) => {
    if (!rec.audioBase64) return;
    const a = document.createElement('a');
    a.href = `data:${rec.mimeType};base64,${rec.audioBase64}`;
    a.download = `${rec.title.replace(/\s+/g, '_')}.webm`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <FileAudio className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />
          <span>Voice Recorder &amp; Transcription Studio</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Record voice notes, save them to your cloud library, transcribe recordings, translate transcripts, and download audio.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-500 mb-1">Recording Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3.5 text-sm"
            />
          </div>
          <LanguageSelect label="Spoken Language" value={language} onChange={setLanguage} />
          <LanguageSelect label="Translate Transcript To" value={targetLanguage} onChange={setTargetLanguage} />
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2 border-t border-slate-100 dark:border-slate-800">
          <div className="text-sm font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
            {isRecording ? `Recording in progress · ${seconds}s` : 'Ready to record'}
          </div>
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            className={`min-h-[46px] px-6 py-2.5 rounded-xl font-semibold text-sm inline-flex items-center gap-2 cursor-pointer ${
              isRecording ? 'bg-rose-600 text-white' : 'bg-[#1746A2] text-white hover:bg-[#123882]'
            }`}
          >
            {isRecording ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-4 h-4 text-[#FFBE3D]" />}
            <span>{isRecording ? 'Stop & Save Recording' : 'Start Recording'}</span>
          </button>
        </div>

        {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>

      {/* Saved Recordings */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Saved Voice Recordings</h2>
        {recordings.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center">
            No saved voice recordings yet. Record a clip above to save and transcribe it.
          </p>
        ) : (
          <div className="space-y-4">
            {recordings.map((rec) => {
              const linked = transcriptions.find((t) => t.recordingId === rec.id);
              return (
                <div
                  key={rec.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-slate-900 dark:text-white">
                        {rec.title}
                      </div>
                      <div className="text-xs text-slate-500 tabular-nums">
                        {getLanguageByCode(rec.language).name} · {rec.durationSeconds}s
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => handleTranscribeAndTranslate(rec)}
                        disabled={busyId === rec.id}
                        className="px-3 py-1.5 rounded-lg bg-[#12B886] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {busyId === rec.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                        <span>Transcribe &amp; Translate</span>
                      </button>
                      {rec.audioBase64 && (
                        <button
                          onClick={() => downloadAudio(rec)}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Audio</span>
                        </button>
                      )}
                      <button
                        onClick={() => deleteUserDocument('voice_recordings', rec.id)}
                        aria-label="Delete recording"
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {rec.audioBase64 && (
                    <audio
                      controls
                      src={`data:${rec.mimeType};base64,${rec.audioBase64}`}
                      className="w-full h-9"
                    />
                  )}

                  {linked && (
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3 space-y-1.5">
                      <p className="text-xs text-slate-700 dark:text-slate-300">
                        <span className="font-semibold">Transcript:</span> {linked.transcript}
                      </p>
                      {linked.translatedTranscript && (
                        <p className="text-xs text-[#12B886]">
                          <span className="font-semibold">Translated:</span> {linked.translatedTranscript}
                        </p>
                      )}
                      <button
                        onClick={() =>
                          shareContent({
                            title: rec.title,
                            text: `${linked.transcript}\n\n${linked.translatedTranscript || ''}`,
                          })
                        }
                        className="text-[11px] font-semibold text-[#1746A2] dark:text-[#FFBE3D] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Share2 className="w-3 h-3" />
                        <span>Share Transcript</span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
