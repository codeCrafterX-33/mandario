"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getServerNowMs } from "@/lib/exam-timer";
import { createPaperAudioSync } from "@/lib/paper-audio";
import { useExamAudio } from "./ExamAudioProvider";

export function PaperAudioPlayer({
  src,
  startedAtMs,
  listeningSeconds,
  clockOffsetMs = 0,
}: {
  src: string;
  startedAtMs: number;
  listeningSeconds: number;
  clockOffsetMs?: number;
}) {
  const { audioRef: ref, prepareAudio } = useExamAudio();
  const syncControllerRef = useRef<ReturnType<typeof createPaperAudioSync> | null>(null);
  const [message, setMessage] = useState("Loading audio…");
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  const timelineDuration = duration ?? listeningSeconds;
  const progress = timelineDuration > 0 ? Math.min(100, (position / timelineDuration) * 100) : 0;

  const nowMs = useCallback(() => getServerNowMs(clockOffsetMs), [clockOffsetMs]);

  const sync = useCallback((seekToClock = false) => {
    const controller = syncControllerRef.current;
    if (!controller) return null;
    const result = controller.sync(seekToClock, nowMs());
    setPosition(result.position);
    if (result.ended) {
      setPlaying(false);
      setMessage("Listening has ended.");
    }
    return result;
  }, [nowMs]);

  const play = useCallback(async () => {
    const audio = ref.current;
    if (!audio) return;
    if ((nowMs() - startedAtMs) / 1000 >= listeningSeconds) {
      audio.pause();
      setPlaying(false);
      setMessage("Listening has ended.");
      return;
    }
    try {
      if (audio.error) audio.load();
      sync(true);
      await audio.play();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setPlaying(false);
      setMessage(error instanceof Error && error.name === "NotAllowedError"
        ? "Your browser blocked audio. Select Play audio to continue."
        : "Audio could not load. Check your connection and try again.");
    }
  }, [ref, nowMs, startedAtMs, listeningSeconds, sync]);

  useEffect(() => {
    const audio = prepareAudio(src);
    if (!audio) return;
    const controller = createPaperAudioSync(audio, startedAtMs, listeningSeconds);
    syncControllerRef.current = controller;
    controller.requestSeek();

    const onPlaying = () => { setPlaying(true); setMessage(""); };
    const onWaiting = () => { setPlaying(false); setMessage("Loading audio…"); };
    const onMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) setDuration(audio.duration);
      sync(false);
    };
    const onSeeked = () => { sync(false); };
    const onTimeupdate = () => { sync(false); };
    const onPause = () => {
      setPlaying(false);
      if ((nowMs() - startedAtMs) / 1000 >= listeningSeconds) {
        setMessage("Listening has ended.");
      }
    };
    const onError = () => {
      setPlaying(false);
      setMessage("Audio unavailable. Check your connection and try again.");
    };

    audio.addEventListener("playing", onPlaying);
    audio.addEventListener("waiting", onWaiting);
    audio.addEventListener("loadedmetadata", onMetadata);
    audio.addEventListener("durationchange", onMetadata);
    audio.addEventListener("canplay", onMetadata);
    audio.addEventListener("seeked", onSeeked);
    audio.addEventListener("timeupdate", onTimeupdate);
    audio.addEventListener("pause", onPause);
    audio.addEventListener("ended", onPause);
    audio.addEventListener("error", onError);

    onMetadata();
    if ((nowMs() - startedAtMs) / 1000 < listeningSeconds) {
      if (audio.paused) void play();
      else if (audio.readyState >= 3) onPlaying();
      else onWaiting();
    }

    const timer = window.setInterval(() => { sync(false); }, 1000);
    return () => {
      window.clearInterval(timer);
      audio.removeEventListener("playing", onPlaying);
      audio.removeEventListener("waiting", onWaiting);
      audio.removeEventListener("loadedmetadata", onMetadata);
      audio.removeEventListener("durationchange", onMetadata);
      audio.removeEventListener("canplay", onMetadata);
      audio.removeEventListener("seeked", onSeeked);
      audio.removeEventListener("timeupdate", onTimeupdate);
      audio.removeEventListener("pause", onPause);
      audio.removeEventListener("ended", onPause);
      audio.removeEventListener("error", onError);
      syncControllerRef.current = null;
      audio.pause();
    };
  }, [play, sync, prepareAudio, src, startedAtMs, listeningSeconds, nowMs]);
  return <div className="rounded-2xl border border-zinc-300 bg-paper p-4">
    <p className="text-sm font-bold">Listening audio</p>
    <p className={message ? "mt-2 text-xs leading-5 text-zinc-600" : "sr-only"} role="status">{message}</p>
    <div className="mt-4" aria-label="Listening recording position at current exam time">
      <div className="mb-2 flex justify-between gap-3 text-xs font-semibold text-zinc-600">
        <span>Audio progress</span>
        <span>{formatTime(position)} / {duration === null ? "--:--" : formatTime(duration)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-200" role="progressbar" aria-label="Listening recording progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full rounded-full bg-vermilion-500 transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} />
      </div>
    </div>
    <button type="button" disabled={playing} onClick={play} className="mt-3 rounded-full bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{playing ? "Audio playing" : "Play audio"}</button>
  </div>;
}
