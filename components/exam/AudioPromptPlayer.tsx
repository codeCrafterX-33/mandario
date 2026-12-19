"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { Pause, Play, Volume2 } from "lucide-react";

type AudioPromptPlayerProps = {
  audioUrl: string | null;
  speechText: string;
  label?: string;
  preload?: "none";
  compactContent?: ReactNode;
  playbackGroup?: string;
  recordingOnly?: boolean;
  onRecordingTime?: (seconds: number | null) => void;
};

const groupPlayback = new Map<string, () => void>();

export function stopAudioPlaybackGroup(group: string) {
  groupPlayback.get(group)?.();
}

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

export function AudioPromptPlayer({ audioUrl, speechText, label = "Play Listening Track", preload, compactContent, playbackGroup, onRecordingTime, recordingOnly = false }: AudioPromptPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const playbackTokenRef = useRef(0);
  const sourceRef = useRef<"recording" | "speech" | null>(null);
  const [playback, setPlayback] = useState<"idle" | "loading" | "playing" | "retry">("idle");
  const [playbackRate, setPlaybackRate] = useState<0.8 | 1>(1);
  const [playCount, setPlayCount] = useState(0);
  const [speechSupported, setSpeechSupported] = useState(false);

  useEffect(() => {
    onRecordingTime?.(playback === "playing" && sourceRef.current === "recording"
      ? audioRef.current?.currentTime ?? null
      : null);
  }, [playback, onRecordingTime]);

  const stopPlayback = useCallback((capturedAudio?: HTMLAudioElement | null) => {
    playbackTokenRef.current += 1;
    const wasSpeaking = sourceRef.current === "speech";
    sourceRef.current = null;
    stopAudioElement(capturedAudio ?? audioRef.current);
    if (wasSpeaking && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setPlayback("idle");
  }, []);

  useEffect(() => {
    if (playback !== "loading") return;
    const token = playbackTokenRef.current;
    const timeout = setTimeout(() => {
      if (playbackTokenRef.current !== token) return;
      stopPlayback();
      setPlayback("retry");
    }, 10_000);
    return () => clearTimeout(timeout);
  }, [playback, stopPlayback]);

  useEffect(() => {
    const capturedAudio = audioRef.current;
    setSpeechSupported(
      typeof window !== "undefined" && "speechSynthesis" in window,
    );
    return () => {
      if (playbackGroup && groupPlayback.get(playbackGroup) === stopPlayback) {
        groupPlayback.delete(playbackGroup);
      }
      stopPlayback(capturedAudio);
    };
  }, [audioUrl, speechText, stopPlayback, playbackGroup]);

  const startSpeechFallback = useCallback(
    (token: number) => {
      if (recordingOnly || typeof window === "undefined" || !("speechSynthesis" in window)) {
        if (playbackTokenRef.current === token) {
          sourceRef.current = null;
          setPlayback("retry");
        }
        return;
      }

      sourceRef.current = "speech";
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(speechText);
      const bestVoice = pickBestChineseVoice();
      if (bestVoice) {
        utterance.voice = bestVoice;
      }
      utterance.lang = bestVoice?.lang || "zh-CN";
      utterance.rate = playbackRate;
      utterance.onstart = () => {
        if (playbackTokenRef.current !== token) return;
        setPlayback("playing");
        setPlayCount((prev) => prev + 1);
      };
      utterance.onend = () => {
        if (playbackTokenRef.current === token) {
          sourceRef.current = null;
          setPlayback("idle");
        }
      };
      utterance.onerror = () => {
        if (playbackTokenRef.current === token) {
          sourceRef.current = null;
          setPlayback("retry");
        }
      };
      setPlayback("loading");
      window.speechSynthesis.speak(utterance);
    },
    [playbackRate, speechText, recordingOnly],
  );

  function recordingFailed(token: number) {
    if (token !== playbackTokenRef.current || sourceRef.current !== "recording") return;
    if (!recordingOnly && speechSupported) startSpeechFallback(token);
    else {
      sourceRef.current = null;
      setPlayback("retry");
    }
  }

  function finishRecording() {
    if (sourceRef.current !== "recording") return;
    sourceRef.current = null;
    setPlayback("idle");
  }

  const handleTogglePlay = () => {
    if (playback === "playing" || playback === "loading") {
      stopPlayback();
      return;
    }

    stopPlayback();
    if (playbackGroup) {
      const previous = groupPlayback.get(playbackGroup);
      if (previous !== stopPlayback) previous?.();
      groupPlayback.set(playbackGroup, stopPlayback);
    }
    const token = playbackTokenRef.current;

    if (audioUrl && audioRef.current) {
      const audioElement = audioRef.current;
      sourceRef.current = "recording";
      if (playback === "retry" || audioElement.error) audioElement.load();
      audioElement.playbackRate = playbackRate;
      audioElement.currentTime = 0;
      setPlayback("loading");

      const playPromise = audioElement.play();
      if (playPromise && typeof playPromise.then === "function") {
        void playPromise
          .then(() => {
            // A late resolution belongs to an older attempt on this same element.
            if (playbackTokenRef.current !== token || sourceRef.current !== "recording") return;
            setPlayCount((prev) => prev + 1);
          })
          .catch(() => recordingFailed(token));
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

  const recording = resolvedSrc ? (
    <audio
      onPlaying={() => { if (sourceRef.current === "recording") setPlayback("playing"); }}
      onWaiting={() => { if (sourceRef.current === "recording") setPlayback("loading"); }}
      onTimeUpdate={onRecordingTime ? (event) => {
        if (playback === "playing" && sourceRef.current === "recording") {
          onRecordingTime(event.currentTarget.currentTime);
        }
      } : undefined}
      onEnded={finishRecording}
      onError={() => recordingFailed(playbackTokenRef.current)}
      onPause={() => { if (audioRef.current?.paused) finishRecording(); }}
      preload={preload}
      ref={audioRef}
      src={resolvedSrc}
    />
  ) : null;

  if (compactContent != null) {
    const active = playback === "playing" || playback === "loading";
    return (
      <>
        {recording}
        <button
          type="button"
          aria-label={active ? `Stop ${speechText}` : label}
          disabled={!audioUrl && (recordingOnly || !speechSupported)}
          onClick={handleTogglePlay}
          className="inline-flex min-h-11 max-w-full items-center gap-2 rounded-lg text-left text-ink hover:text-vermilion-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vermilion-600 disabled:opacity-60"
        >
          {compactContent}
          {active ? <Pause size={16} aria-hidden="true" className="shrink-0" /> : <Volume2 size={16} aria-hidden="true" className="shrink-0 text-vermilion-600" />}
        </button>
        {playback === "retry" && <p role="status" className="text-xs">Audio couldn’t load. Try again.</p>}
      </>
    );
  }

  return (
    <div className="audio-prompt-controls mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-vermilion-200 bg-vermilion-50/70 px-4 py-3">
      {recording}

      <div className="audio-prompt-main flex items-center gap-3">
        <button
          className="audio-prompt-play inline-flex items-center gap-2 rounded-full bg-vermilion-500 px-4 py-2 text-xs font-bold text-white transition hover:bg-vermilion-600 disabled:opacity-50"
          disabled={!audioUrl && (recordingOnly || !speechSupported)}
          onClick={handleTogglePlay}
          type="button"
        >
          {playback === "playing" || playback === "loading" ? <Pause size={14} /> : <Play size={14} />}
          {playback === "loading" ? "Cancel loading" : playback === "retry" ? "Retry audio" : playback === "playing" ? "Pause Audio" : label}
        </button>
        <span className="audio-prompt-count inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600">
          <Volume2 size={14} />
          Played {playCount} {playCount === 1 ? "time" : "times"}
        </span>
      </div>

      {playback === "retry" && <span role="status" className="text-xs">Audio couldn’t load. Try again.</span>}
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
