import React, { useEffect, useRef, useState } from 'react';
import { Download, Loader2, Pause, Play, Volume2 } from 'lucide-react';
import { synthesizeSpeechAI } from '../lib/aiClient';
import { useAuth } from '../context/AuthContext';
import { getLanguageByCode } from '../data/languages';

interface SpeechAudioControlsProps {
  text: string;
  languageCode: string;
  label?: string;
}

export const SpeechAudioControls: React.FC<SpeechAudioControlsProps> = ({
  text,
  languageCode,
  label = 'Listen',
}) => {
  const { settings, isOnline } = useAuth();
  const [voiceGender, setVoiceGender] = useState<'female' | 'male'>(settings.voiceGender || 'female');
  const [rate, setRate] = useState<number>(settings.speechRate || 1.0);
  const [loading, setLoading] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [error, setError] = useState('');
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastTextRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl);
      }
    };
  }, [audioUrl]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = rate;
    }
  }, [rate]);

  const handlePlay = async () => {
    if (!text.trim()) return;
    setError('');

    // Resume if paused on same audio
    if (audioRef.current && paused && lastTextRef.current === `${text}:${voiceGender}`) {
      audioRef.current.play();
      setPlaying(true);
      setPaused(false);
      return;
    }

    // Pause if currently playing
    if (audioRef.current && playing && !paused) {
      audioRef.current.pause();
      setPaused(true);
      setPlaying(false);
      return;
    }

    const langCap = getLanguageByCode(languageCode);

    if (!isOnline) {
      if ('speechSynthesis' in window && langCap.browserTtsLikely) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = langCap.bcp47;
        utter.rate = rate;
        utter.onend = () => setPlaying(false);
        setPlaying(true);
        window.speechSynthesis.speak(utter);
        return;
      }
      setError(`Offline TTS is unavailable for ${langCap.name}. Connect to the internet for VAvus Cloud Voice.`);
      return;
    }

    setLoading(true);
    try {
      const { audioBase64 } = await synthesizeSpeechAI({
        text: text.trim(),
        voiceGender,
        style: `Natural ${langCap.name} pronunciation`,
      });
      const byteString = atob(audioBase64);
      const bytes = new Uint8Array(byteString.length);
      for (let i = 0; i < byteString.length; i++) {
        bytes[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'audio/wav' });
      const url = URL.createObjectURL(blob);
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(url);
      lastTextRef.current = `${text}:${voiceGender}`;

      const audio = new Audio(url);
      audio.playbackRate = rate;
      audioRef.current = audio;
      audio.onended = () => {
        setPlaying(false);
        setPaused(false);
      };
      await audio.play();
      setPlaying(true);
      setPaused(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate speech.');
    } finally {
      setLoading(false);
    }
  };

  const handleDownloadAudio = () => {
    if (!audioUrl) return;
    const a = document.createElement('a');
    a.href = audioUrl;
    a.download = `vavus-speech-${languageCode}.wav`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handlePlay}
          disabled={loading || !text.trim()}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1746A2] text-white text-xs font-semibold hover:bg-[#123882] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : playing && !paused ? (
            <Pause className="w-4 h-4" />
          ) : (
            <Play className="w-4 h-4" />
          )}
          <span>{playing && !paused ? 'Pause' : paused ? 'Resume' : label}</span>
        </button>

        <select
          aria-label="Voice gender"
          value={voiceGender}
          onChange={(e) => {
            setVoiceGender(e.target.value as 'female' | 'male');
            lastTextRef.current = '';
          }}
          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200"
        >
          <option value="female">Female Voice (Kore)</option>
          <option value="male">Male Voice (Charon)</option>
        </select>

        <select
          aria-label="Speaking speed"
          value={rate}
          onChange={(e) => setRate(Number(e.target.value))}
          className="min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums"
        >
          <option value={0.75}>0.75x</option>
          <option value={1}>1.0x</option>
          <option value={1.25}>1.25x</option>
          <option value={1.5}>1.5x</option>
        </select>

        {audioUrl && (
          <button
            type="button"
            onClick={handleDownloadAudio}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>WAV</span>
          </button>
        )}
      </div>

      {error && (
        <p className="text-xs text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
          <Volume2 className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
