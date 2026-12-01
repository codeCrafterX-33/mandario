"use client";
import { useEffect, useRef, useState } from "react";

export function PaperAudioPlayer({ src, startedAtMs, listeningSeconds }: { src: string; startedAtMs: number; listeningSeconds: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [message, setMessage] = useState("Play the timed listening track. It resumes at the current exam time, not the beginning.");
  const [playing, setPlaying] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [duration, setDuration] = useState<number | null>(null);
  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
  const elapsed = Math.max(0, (nowMs - startedAtMs) / 1000);
  const timelineDuration = duration ?? listeningSeconds;
  const position = Math.min(elapsed, timelineDuration);
  const progress = timelineDuration > 0 ? Math.min(100, (position / timelineDuration) * 100) : 0;
  const sync = () => {
    const audio = ref.current;
    if (!audio) return;
    const elapsed = Math.max(0, (Date.now() - startedAtMs) / 1000);
    if (elapsed >= listeningSeconds) { audio.pause(); setPlaying(false); return; }
    if (Number.isFinite(audio.duration) && Math.abs(audio.currentTime - elapsed) > 2) audio.currentTime = Math.min(elapsed, audio.duration);
  };
  useEffect(() => {
    const element = ref.current;
    const tick = () => setNowMs(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => { window.clearInterval(timer); element?.pause(); };
  }, []);
  const play = async () => {
    const audio = ref.current;
    if (!audio) return;
    try {
      sync();
      await audio.play(); setPlaying(true); setMessage("Listening track is playing in sync with the exam clock.");
    } catch { setPlaying(false); setMessage("Audio could not play. Check your connection, then retry. The exam clock keeps running."); }
  };
  return <div className="rounded-2xl border border-zinc-300 bg-paper p-4">
    <audio ref={ref} src={src} preload="auto" onLoadedMetadata={() => { const audio = ref.current; if (audio && Number.isFinite(audio.duration)) setDuration(audio.duration); sync(); }} onTimeUpdate={sync} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setMessage("Audio unavailable. Check your connection and retry; the exam clock keeps running."); }} />
    <p className="text-sm font-bold">Full listening paper · played twice in the original recording</p>
    <p className="mt-2 text-xs leading-5 text-zinc-600" role="status">{message}</p>
    <div className="mt-4" aria-label="Listening recording position at current exam time">
      <div className="mb-2 flex justify-between gap-3 text-xs font-semibold text-zinc-600">
        <span>Recording position</span>
        <span>{formatTime(position)} / {duration === null ? "--:--" : formatTime(duration)}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-zinc-200" role="progressbar" aria-label="Listening recording progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
        <div className="h-full rounded-full bg-vermilion-500 transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} />
      </div>
      <p className="mt-2 text-xs text-zinc-500">Position follows the exam clock. The recording resumes here after a refresh or retry.</p>
    </div>
    <button type="button" disabled={playing} onClick={play} className="mt-3 rounded-full bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{playing ? "Audio playing" : "Play / retry timed audio"}</button>
  </div>;
}
