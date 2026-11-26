import React, { useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Copy,
  Loader2,
  Mic,
  MicOff,
  Share2,
  Square,
  Users,
  Volume2,
} from 'lucide-react';
import { LanguageSelect } from '../components/LanguageSelect';
import { SpeechAudioControls } from '../components/SpeechAudioControls';
import {
  blobToBase64,
  transcribeAudioAI,
  translateWithAI,
} from '../lib/aiClient';
import {
  saveTranslationRecord,
  saveVoiceRecordingRecord,
  saveVoiceTranscriptionRecord,
} from '../lib/firestoreService';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';
import { shareContent } from '../lib/exportUtils';

interface VoiceAndConversationScreenProps {
  mode: 'voice' | 'conversation';
  sourceLang: string;
  targetLang: string;
  setSourceLang: (code: string) => void;
  setTargetLang: (code: string) => void;
  onSwapLanguages: () => void;
}

interface ConversationTurn {
  id: string;
  speaker: 'A' | 'B';
  fromLang: string;
  toLang: string;
  spokenText: string;
  translatedText: string;
}

export const VoiceAndConversationScreen: React.FC<VoiceAndConversationScreenProps> = ({
  mode,
  sourceLang,
  targetLang,
  setSourceLang,
  setTargetLang,
  onSwapLanguages,
}) => {
  const { user, isOnline } = useAuth();
  const [activeSpeaker, setActiveSpeaker] = useState<'A' | 'B' | null>(null);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [finalTranscript, setFinalTranscript] = useState('');
  const [translatedText, setTranslatedText] = useState('');
  const [turns, setTurns] = useState<ConversationTurn[]>([]);
  const [processing, setProcessing] = useState(false);
  const [permissionState, setPermissionState] = useState<'idle' | 'granted' | 'denied'>('idle');
  const [error, setError] = useState('');
  const [recordingSeconds, setRecordingSeconds] = useState(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const startTimeRef = useRef<number>(0);

  const startCapture = async (speaker: 'A' | 'B') => {
    setError('');
    if (!isOnline) {
      setError('Cloud voice transcription and translation require an internet connection.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      setPermissionState('granted');
      setActiveSpeaker(speaker);
      setLiveTranscript('');
      setRecordingSeconds(0);
      startTimeRef.current = Date.now();
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        if (timerRef.current) clearInterval(timerRef.current);
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {
            // ignore
          }
        }

        const duration = Math.max(1, Math.round((Date.now() - startTimeRef.current) / 1000));
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        await processRecordedAudio(blob, duration, speaker);
      };

      recorder.start();
      timerRef.current = window.setInterval(() => {
        setRecordingSeconds((s) => s + 1);
      }, 1000);

      // Start live browser SpeechRecognition preview when supported for that language
      const fromCode = speaker === 'A' ? (sourceLang === 'auto' ? 'en' : sourceLang) : targetLang;
      const langCap = getLanguageByCode(fromCode);
      const SpeechRec =
        (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
          .SpeechRecognition ||
        (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

      if (SpeechRec && langCap.browserSttLikely) {
        try {
          const rec = new SpeechRec() as {
            lang: string;
            interimResults: boolean;
            continuous: boolean;
            onresult: (ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
            onerror: () => void;
            start: () => void;
            stop: () => void;
          };
          rec.lang = langCap.bcp47;
          rec.interimResults = true;
          rec.continuous = true;
          rec.onresult = (event) => {
            let txt = '';
            for (let i = 0; i < event.results.length; i++) {
              txt += `${event.results[i][0].transcript} `;
            }
            setLiveTranscript(txt.trim());
          };
          rec.onerror = () => {};
          rec.start();
          recognitionRef.current = rec;
        } catch {
          // Graceful fallback to server transcription on stop
        }
      }
    } catch (err) {
      setPermissionState('denied');
      setError(
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone access was denied. Allow microphone permission in your browser settings to record voice translations.'
          : err instanceof Error
          ? err.message
          : 'Unable to access microphone.'
      );
    }
  };

  const stopCapture = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setActiveSpeaker(null);
  };

  const processRecordedAudio = async (blob: Blob, duration: number, speaker: 'A' | 'B') => {
    setProcessing(true);
    setError('');
    try {
      const fromLangCode = speaker === 'A' ? sourceLang : targetLang;
      const toLangCode = speaker === 'A' ? targetLang : sourceLang === 'auto' ? 'en' : sourceLang;
      const fromName = fromLangCode === 'auto' ? 'auto' : getLanguageByCode(fromLangCode).name;
      const toName = getLanguageByCode(toLangCode).name;

      const base64Audio = await blobToBase64(blob);
      const sttRes = await transcribeAudioAI({
        base64Audio,
        mimeType: blob.type || 'audio/webm',
        languageHint: fromName,
      });

      const spoken = sttRes.transcript || liveTranscript;
      if (!spoken.trim()) {
        throw new Error('No speech was detected in the recording. Please speak clearly and try again.');
      }

      const trRes = await translateWithAI({
        text: spoken,
        sourceLang: fromName,
        targetLang: toName,
        style: 'neutral',
      });

      setFinalTranscript(spoken);
      setTranslatedText(trRes.translatedText);

      if (mode === 'conversation') {
        setTurns((prev) => [
          {
            id: `${Date.now()}`,
            speaker,
            fromLang: fromLangCode === 'auto' ? trRes.detectedLang : fromLangCode,
            toLang: toLangCode,
            spokenText: spoken,
            translatedText: trRes.translatedText,
          },
          ...prev,
        ]);
      }

      if (user) {
        const recId = await saveVoiceRecordingRecord({
          uid: user.uid,
          title: `${mode === 'conversation' ? `Conversation Speaker ${speaker}` : 'Voice Translation'} · ${new Date().toLocaleTimeString()}`,
          language: fromLangCode,
          durationSeconds: duration,
          mimeType: (blob.type || 'audio/webm').split(';')[0],
          audioBase64: base64Audio.length <= 680000 ? base64Audio : undefined,
        });
        await saveVoiceTranscriptionRecord({
          uid: user.uid,
          recordingId: recId,
          language: fromLangCode,
          targetLanguage: toLangCode,
          transcript: spoken,
          translatedTranscript: trRes.translatedText,
        });
        await saveTranslationRecord({
          uid: user.uid,
          sourceLang: fromLangCode,
          targetLang: toLangCode,
          detectedLang: trRes.detectedLang,
          sourceText: spoken,
          translatedText: trRes.translatedText,
          style: 'neutral',
          alternatives: trRes.alternatives,
          mode: mode === 'conversation' ? 'conversation' : 'voice',
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Voice processing failed.');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white flex items-center gap-2.5">
          {mode === 'conversation' ? <Users className="w-6 h-6 text-[#12B886]" /> : <Mic className="w-6 h-6 text-[#1746A2] dark:text-[#FFBE3D]" />}
          <span>{mode === 'conversation' ? 'Two-Person Conversation Mode' : 'AI Voice Translator'}</span>
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {mode === 'conversation'
            ? 'Separate speaker controls for two-way live multilingual conversations.'
            : 'Speak into your microphone for cloud speech-to-text transcription and natural voice translation.'}
        </p>
      </div>

      {/* Language Bar */}
      <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-3 items-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
        <LanguageSelect
          label={mode === 'conversation' ? 'Speaker A Language' : 'Spoken Language'}
          value={sourceLang}
          onChange={setSourceLang}
          includeAuto={mode === 'voice'}
          showCapabilityNote
        />
        <button
          type="button"
          onClick={onSwapLanguages}
          disabled={sourceLang === 'auto'}
          aria-label="Swap languages"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center text-[#1746A2] dark:text-[#FFBE3D] disabled:opacity-40 cursor-pointer"
        >
          <ArrowLeftRight className="w-4 h-4" />
        </button>
        <LanguageSelect
          label={mode === 'conversation' ? 'Speaker B Language' : 'Target Voice Language'}
          value={targetLang}
          onChange={setTargetLang}
          showCapabilityNote
        />
      </div>

      {permissionState === 'denied' && (
        <div className="rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-sm text-amber-900 dark:text-amber-200">
          <MicOff className="w-5 h-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Microphone Permission Required</p>
            <p className="text-xs mt-1">
              VAvus needs microphone permission solely while you hold or press Record. Enable microphone access in your browser address bar and try again.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-sm text-rose-700 dark:text-rose-300">
          {error}
        </div>
      )}

      {/* Microphone Capture Controls */}
      {mode === 'voice' ? (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 flex flex-col items-center text-center space-y-5">
          <button
            type="button"
            onClick={() => (activeSpeaker ? stopCapture() : startCapture('A'))}
            disabled={processing}
            className={`w-24 h-24 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer shadow-md ${
              activeSpeaker
                ? 'bg-rose-600 text-white'
                : 'bg-[#1746A2] text-white hover:bg-[#123882]'
            }`}
            aria-label={activeSpeaker ? 'Stop recording' : 'Start voice recording'}
          >
            {processing ? (
              <Loader2 className="w-9 h-9 animate-spin" />
            ) : activeSpeaker ? (
              <Square className="w-8 h-8 fill-current" />
            ) : (
              <Mic className="w-9 h-9 text-[#FFBE3D]" />
            )}
          </button>

          <div className="space-y-1">
            <div className="text-base font-semibold text-slate-900 dark:text-white tabular-nums">
              {processing
                ? 'Transcribing & Translating...'
                : activeSpeaker
                ? `Listening · ${recordingSeconds}s (Tap to stop & translate)`
                : 'Tap Microphone to Speak'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {liveTranscript
                ? `Live preview: "${liveTranscript}"`
                : 'Audio is transcribed securely on the VAvus server via Gemini Speech.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {(['A', 'B'] as const).map((spk) => {
            const langCode = spk === 'A' ? (sourceLang === 'auto' ? 'en' : sourceLang) : targetLang;
            const langCap = getLanguageByCode(langCode);
            const isRecordingThis = activeSpeaker === spk;
            return (
              <div
                key={spk}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col items-center text-center space-y-4"
              >
                <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Speaker {spk} · {langCap.name} ({langCap.nativeName})
                </div>
                <button
                  type="button"
                  onClick={() => (isRecordingThis ? stopCapture() : startCapture(spk))}
                  disabled={processing || (activeSpeaker !== null && !isRecordingThis)}
                  className={`w-full min-h-[56px] rounded-xl font-semibold text-sm flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-40 ${
                    isRecordingThis
                      ? 'bg-rose-600 text-white'
                      : spk === 'A'
                      ? 'bg-[#1746A2] text-white hover:bg-[#123882]'
                      : 'bg-[#12B886] text-white hover:bg-[#0ea376]'
                  }`}
                >
                  {isRecordingThis ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
                  <span>
                    {isRecordingThis
                      ? `Stop (${recordingSeconds}s)`
                      : `Speak as Speaker ${spk}`}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Results Area */}
      {mode === 'voice' && (finalTranscript || translatedText) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Spoken Transcript
            </div>
            <p className="text-base text-slate-900 dark:text-white leading-relaxed">
              {finalTranscript}
            </p>
            <button
              onClick={() => navigator.clipboard.writeText(finalTranscript)}
              className="text-xs font-medium text-[#1746A2] dark:text-[#FFBE3D] inline-flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copy transcript
            </button>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="text-xs font-semibold text-[#12B886]">
              Translated Speech ({getLanguageByCode(targetLang).name})
            </div>
            <p className="text-base text-slate-900 dark:text-white leading-relaxed">
              {translatedText}
            </p>
            <SpeechAudioControls text={translatedText} languageCode={targetLang} label="Play Translation" />
            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => navigator.clipboard.writeText(translatedText)}
                className="text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy
              </button>
              <button
                onClick={() =>
                  shareContent({
                    title: 'VAvus Voice Translation',
                    text: `${finalTranscript}\n\n-> ${translatedText}`,
                  })
                }
                className="text-xs font-medium text-slate-600 dark:text-slate-300 inline-flex items-center gap-1 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" />
                Share transcript
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === 'conversation' && turns.length > 0 && (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-[#12B886]" />
            <span>Conversation Transcript</span>
          </h2>
          <div className="space-y-4">
            {turns.map((turn) => (
              <div
                key={turn.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-semibold text-slate-700 dark:text-slate-200">
                    Speaker {turn.speaker} ({getLanguageByCode(turn.fromLang).name} → {getLanguageByCode(turn.toLang).name})
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{turn.spokenText}</p>
                <p className="text-base font-medium text-[#1746A2] dark:text-[#FFBE3D]">
                  {turn.translatedText}
                </p>
                <SpeechAudioControls text={turn.translatedText} languageCode={turn.toLang} label="Speak Reply" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
