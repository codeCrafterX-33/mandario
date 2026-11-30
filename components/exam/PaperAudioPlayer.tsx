"use client";
import { useEffect, useRef, useState } from "react";

export function PaperAudioPlayer({ src, startedAtMs, listeningSeconds }: { src: string; startedAtMs: number; listeningSeconds: number }) {
  const ref = useRef<HTMLAudioElement>(null);
  const [message, setMessage] = useState("Play the timed listening track. It resumes at the current exam time, not the beginning.");
  const [playing, setPlaying] = useState(false);
  const sync = () => {
    const audio = ref.current;
    if (!audio) return;
    const elapsed = Math.max(0, (Date.now() - startedAtMs) / 1000);
    if (elapsed >= listeningSeconds) { audio.pause(); setPlaying(false); return; }
    if (Number.isFinite(audio.duration) && Math.abs(audio.currentTime - elapsed) > 2) audio.currentTime = Math.min(elapsed, audio.duration);
  };
  useEffect(() => {
    const element = ref.current;
    return () => { element?.pause(); };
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
    <audio ref={ref} src={src} preload="auto" onLoadedMetadata={sync} onTimeUpdate={sync} onPause={() => setPlaying(false)} onEnded={() => setPlaying(false)} onError={() => { setPlaying(false); setMessage("Audio unavailable. Check your connection and retry; the exam clock keeps running."); }} />
    <p className="text-sm font-bold">Full listening paper · played twice in the original recording</p>
    <p className="mt-2 text-xs leading-5 text-zinc-600" role="status">{message}</p>
    <button type="button" disabled={playing} onClick={play} className="mt-3 rounded-full bg-ink px-5 py-2 text-sm font-bold text-white disabled:opacity-50">{playing ? "Audio playing" : "Play / retry timed audio"}</button>
  </div>;
}
