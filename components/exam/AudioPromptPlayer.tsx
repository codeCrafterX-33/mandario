"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";

type AudioPromptPlayerProps = {
  audioUrl: string | null;
  speechText: string;
  label?: string;
  preload?: "none";
};

export function stopAudioElement(audioElement: HTMLAudioElement | null): void {
  if (!audioElement) return;
  audioElement.pause();
  audioElement.currentTime = 0;
}

function pickBestChineseVoice(): SpeechSynthesisVoice | null {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  const zhVoices = voices.filter((v) =>
    /^zh(-|_)?(cn|hans|sg)/i.test(v.lang) || v.lang.toLowerCase() === "zh",
  );
  if (zhVoices.length === 0) return null;

  const scoreVoice = (v: SpeechSynthesisVoice): number => {
    const name = v.name.toLowerCase();
    let score = 0;
    if (/zh(-|_)?cn/i.test(v.lang)) score += 10;
    if (/natural|neural|online/i.test(name)) score += 40;
    if (/xiaoxiao|yunxi|yunjian|xiaoyi/i.test(name)) score += 30;
    if (/google\s*普通话|google\s*mandarin/i.test(name)) score += 28;
    if (/enhanced|premium/i.test(name)) score += 24;
    if (/tingting|ting-ting|meijia|sinji/i.test(name)) score += 16;
    return score;
  };

  return [...zhVoices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0] ?? null;
}

export function AudioPromptPlayer({ audioUrl, speechText, label = "Play Listening Track", preload }: AudioPromptPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackTokenRef = useRef(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<0.8 | 1>(1);
  const [playCount, setPlayCount] = useState(0);
  const [speechSupported, setSpeechSupported] = useState(false);

  const stopPlayback = useCallback((capturedAudio?: HTMLAudioElement | null) => {
    playbackTokenRef.current += 1;
    stopAudioElement(capturedAudio ?? audioRef.current);
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    const capturedAudio = audioRef.current;
    setSpeechSupported(
      typeof window !== "undefined" && "speechSynthesis" in window,
    );
    return () => {
      stopPlayback(capturedAudio);
    };
  }, [audioUrl, speechText, stopPlayback]);

  const startSpeechFallback = useCallback(
    (token: number) => {
      if (typeof window === "undefined" || !("speechSynthesis" in window)) {
        if (playbackTokenRef.current === token) {
          setIsPlaying(false);
        }
        return;
      }

      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(speechText);
      const bestVoice = pickBestChineseVoice();
      if (bestVoice) {
        utterance.voice = bestVoice;
      }
      utterance.lang = bestVoice?.lang || "zh-CN";
      utterance.rate = playbackRate;
      utterance.onend = () => {
        if (playbackTokenRef.current === token) {
          setIsPlaying(false);
        }
      };
      utterance.onerror = () => {
        if (playbackTokenRef.current === token) {
          setIsPlaying(false);
        }
      };
      setIsPlaying(true);
      setPlayCount((prev) => prev + 1);
      window.speechSynthesis.speak(utterance);
    },
    [playbackRate, speechText],
  );

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopPlayback();
      return;
    }

    stopPlayback();
    const token = playbackTokenRef.current;

    if (audioUrl && audioRef.current) {
      const audioElement = audioRef.current;
      audioElement.playbackRate = playbackRate;
      audioElement.currentTime = 0;
      setIsPlaying(true);

      const playPromise = audioElement.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            if (playbackTokenRef.current !== token) {
              stopAudioElement(audioElement);
              return;
            }
            setPlayCount((prev) => prev + 1);
          })
          .catch(() => {
            if (playbackTokenRef.current !== token) return;
            setIsPlaying(false);
            if (speechSupported) {
              startSpeechFallback(token);
            }
          });
      } else {
        setPlayCount((prev) => prev + 1);
      }
      return;
    }

    startSpeechFallback(token);
  };

  const resolvedSrc =
    audioUrl && audioUrl.startsWith("/audio/") && !audioUrl.includes("?")
      ? `${audioUrl}?v=2`
      : audioUrl;

  return (
    <div className="audio-prompt-controls mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-vermilion-200 bg-vermilion-50/70 px-4 py-3">
      {resolvedSrc ? (
        <audio
          onEnded={() => setIsPlaying(false)}
          onError={() => setIsPlaying(false)}
          onPause={() => setIsPlaying(false)}
          preload={preload}
          ref={audioRef}
          src={resolvedSrc}
        />
      ) : null}

      <div className="audio-prompt-main flex items-center gap-3">
        <button
          className="audio-prompt-play inline-flex items-center gap-2 rounded-full bg-vermilion-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-vermilion-600 disabled:opacity-50"
          disabled={!audioUrl && !speechSupported}
          onClick={handleTogglePlay}
          type="button"
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
          {isPlaying ? "Pause Audio" : label}
        </button>
        <span className="audio-prompt-count inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600">
          <Volume2 size={14} />
          Played {playCount} {playCount === 1 ? "time" : "times"}
        </span>
      </div>

      <div className="audio-prompt-speed flex items-center gap-1.5">
        <span className="text-xs font-semibold text-zinc-500">Speed:</span>
        {([0.8, 1] as const).map((rate) => (
          <button
            className={`rounded-full px-2.5 py-1 text-xs font-bold transition ${
              playbackRate === rate
                ? "bg-ink text-white"
                : "bg-white text-zinc-700 hover:bg-zinc-100"
            }`}
            key={rate}
            onClick={() => {
              setPlaybackRate(rate);
              if (audioRef.current) {
                audioRef.current.playbackRate = rate;
              }
            }}
            type="button"
          >
            {rate}x
          </button>
        ))}
      </div>
    </div>
  );
}
