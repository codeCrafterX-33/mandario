"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { beginExam } from "@/app/exam/[slug]/start/actions";
import { formatPaperTime, type PaperConfig } from "@/lib/hsk-paper";
import { useExamAudio } from "./ExamAudioProvider";
import { beginExamAfterAudio } from "@/lib/paper-audio";

export function BeginExamButton({ slug, retake, title, durationMinutes, paperConfig }: {
  slug: string; retake: boolean; title: string; durationMinutes: number; paperConfig: PaperConfig | null;
}) {
  const router = useRouter();
  const { prepareAudio, audioRef } = useExamAudio();
  const dialog = useRef<HTMLDialogElement>(null);
  const starting = useRef(false);
  const leaving = useRef(false);
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const [ready, setReady] = useState(!paperConfig);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (dialog.current && !dialog.current.open) {
      dialog.current.showModal();
    }
    if (!paperConfig) return;
    const audio = prepareAudio(paperConfig.audioUrl);
    if (!audio) return;
    audio.pause();
    if (audio.readyState >= 1) {
      audio.currentTime = 0;
    }
    const canplay = () => { setReady(true); setError(null); };
    const failed = () => { setReady(false); setError("Audio could not load. Check your connection, then try again. Your time has not started."); };
    audio.addEventListener("canplay", canplay);
    audio.addEventListener("error", failed);
    if (audio.readyState >= 3) canplay();
    return () => {
      audio.removeEventListener("canplay", canplay);
      audio.removeEventListener("error", failed);
    };
  }, [open, paperConfig, prepareAudio]);

  useEffect(() => () => {
    if (!leaving.current) audioRef.current?.pause();
  }, [audioRef]);

  function close() {
    if (starting.current) return;
    audioRef.current?.pause();
    dialog.current?.close();
    setOpen(false);
  }

  async function start() {
    if (starting.current || !ready) return;
    starting.current = true;
    setPending(true);
    setError(null);
    try {
      // play() is called inside the user's click, before awaiting the server.
      // Its promise resolves only after playback has actually begun.
      const audio = paperConfig ? audioRef.current : null;
      if (paperConfig && !audio) throw new Error("Audio is unavailable");
      const destination = await beginExamAfterAudio(audio, () => beginExam(slug));
      leaving.current = true;
      router.push(destination);
    } catch (err) {
      audioRef.current?.pause();
      setError(
        err instanceof Error && err.name === "NotAllowedError"
          ? "Your browser blocked audio playback. Allow sound and try again. Your time has not started."
          : "We couldn’t start your exam. Check your connection and try again. Your time has not started.",
      );
      starting.current = false;
      setPending(false);
    }
  }

  const buttonClass = "inline-flex items-center justify-center gap-2 rounded-full bg-[#e44747] px-7 py-3.5 text-base font-bold text-white transition hover:brightness-95 disabled:opacity-50";
  return <div>
    <button type="button" onClick={() => { setError(null); setOpen(true); }} className={buttonClass}>
      {retake ? "Begin Retake" : "Begin Exam"} <ArrowRight size={18} />
    </button>
    <dialog ref={dialog} aria-labelledby="exam-briefing-title" onCancel={event => { event.preventDefault(); close(); }} className="m-auto w-[calc(100%_-_2rem)] max-h-[90svh] overflow-y-auto max-w-lg rounded-3xl bg-white p-7 text-ink shadow-2xl backdrop:bg-black/60 sm:p-9">
      <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">Before you begin</p>
      <h2 id="exam-briefing-title" className="mt-3 text-2xl font-bold">{title}</h2>
      {paperConfig ? <>
        <p className="mt-4 text-sm leading-6 text-zinc-600">Put on your headphones and find a quiet place. You’ll work through these sections in order.</p>
        <dl className="my-5 divide-y divide-zinc-100 rounded-2xl border border-zinc-200 px-4 text-sm">
          {[
            ["Listening", paperConfig.listeningSeconds],
            ["Check listening answers", paperConfig.transferSeconds],
            ["Reading", paperConfig.readingSeconds],
            ...(paperConfig.writingSeconds ? [["Writing", paperConfig.writingSeconds]] : []),
          ].map(([label, seconds]) => <div key={label} className="flex justify-between gap-4 py-3"><dt>{label}</dt><dd className="font-bold">{formatPaperTime(Number(seconds))}</dd></div>)}
        </dl>
        <p className="text-sm leading-6 text-zinc-600">Your timer starts when the audio begins. Each section closes when its time ends. Your answers are saved as you work.</p>
      </> : <p className="my-5 text-sm leading-6 text-zinc-600">You have {durationMinutes} minutes. Your answers are saved as you work. Review them before you submit.</p>}
      <p role="status" className={!pending && !ready && !error ? "mt-4 text-sm text-zinc-600" : "sr-only"}>
        {pending ? "Starting exam…" : !ready && !error ? "Loading audio. Your timer hasn’t started." : paperConfig && !error ? "Audio ready." : ""}
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex flex-wrap justify-end gap-3">
        <button type="button" disabled={pending} onClick={close} className="rounded-full border border-zinc-300 px-5 py-3 text-sm font-bold disabled:opacity-50">Not yet</button>
        {error && !ready && <button type="button" onClick={() => { setError(null); audioRef.current?.load(); }} className={buttonClass}>Retry audio</button>}
        <button type="button" disabled={pending || !ready} onClick={() => void start()} className={buttonClass}>{pending ? "Starting…" : paperConfig ? "Start listening" : "Start exam"}</button>
      </div>
    </dialog>
  </div>;
}
