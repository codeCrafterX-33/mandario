"use client";
import { useCallback, useEffect, useRef, useState } from "react";

export function PaperAudioPlayer({ src, startedAtMs, listeningSeconds }: { src: string; startedAtMs: number; listeningSeconds: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [message, setMessage] = useState("Loading audio…");
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  const timelineDuration = duration ?? listeningSeconds;
  const progress = timelineDuration > 0 ? Math.min(100, (position / timelineDuration) * 100) : 0;
  const sync = useCallback(() => {
    const audio = ref.current;
    if (!audio) return;
    const elapsed = Math.max(0, (Date.now() - startedAtMs) / 1000);
    if (elapsed >= listeningSeconds) { audio.pause(); setPlaying(false); return; }
    if (Number.isFinite(audio.duration) && Math.abs(audio.currentTime - elapsed) > 2) audio.currentTime = Math.min(elapsed, audio.duration);
  }, [startedAtMs, listeningSeconds]);
  const play = useCallback(async () => {
    const audio = ref.current;
    if (!audio) return;
    if ((Date.now() - startedAtMs) / 1000 >= listeningSeconds) {
      setMessage("Listening has ended.");
      return;
    }
    try {
      if (audio.error) audio.load();
      sync();
      await audio.play();
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") return;
      setPlaying(false);
      setMessage(error instanceof Error && error.name === "NotAllowedError"
        ? "Your browser blocked audio. Select Enable sound to continue."
        : "Audio could not load. Check your connection and try again.");
    }
  }, [sync, startedAtMs, listeningSeconds, src]);
  useEffect(() => {
    const audio = ref.current;
    void play();
    return () => audio?.pause();
  }, [play]);
  return <div className="rounded-2xl border border-zinc-300 bg-paper p-4">
    <audio ref={ref} src={src} preload="auto" onPlaying={() => { setPlaying(true); setMessage("Playing"); }} onWaiting={() => { setPlaying(false); setMessage("Buffering audio…"); }} onLoadedMetadata={() => { const audio = ref.current; if (audio && Number.isFinite(audio.duration)) setDuration(audio.duration); sync(); }} onTimeUpdate={() => { sync(); setPosition(ref.current?.currentTime ?? 0); }} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setMessage("Audio unavailable. Check your connection and try again."); }} />
    <p className="text-sm font-bold">Listening audio</p>
    <p className="mt-2 text-xs leading-5 text-zinc-600" role="status">{message}</p>
    <div className="mt-4" aria-label="Listening recording position at current exam time">
      <div className="mb-2 flex justify-between gap-3 text-xs font-semibold text-zinc-600">
        <span>Recording position</span>
        <span>{formatTime(position)} / {duration === null ? "--:--" : formatTime(duration)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-200" role="progressbar" aria-label="Listening recording progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full rounded-full bg-vermilion-500 transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} />
      </div>
    </div>
    <button type="button" disabled={playing} onClick={play} className="mt-3 rounded-full bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{playing ? "Audio playing" : "Enable sound / Retry"}</button>
  </div>;
}
