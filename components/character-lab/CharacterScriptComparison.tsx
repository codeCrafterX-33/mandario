"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import {
  checkComparisonGuide, getScriptComparison, type ComparisonProps, type ScriptComparison, type ScriptForm,
} from "@/lib/character-script-comparison";
import { CharacterPracticePad } from "./CharacterPracticePad";

export function CharacterScriptComparison({ character, word, onOpen }: ComparisonProps & { onOpen?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const title = useId();
  const comparison = getScriptComparison(character, word);
  if (!comparison) return null;

  return <>
    <button ref={trigger} type="button" className="character-lab-text-button" aria-haspopup="dialog"
      onClick={() => { onOpen?.(); dialog.current?.showModal(); dialog.current?.scrollTo(0, 0); setOpen(true); }}>
      {comparison.label}
    </button>
    <dialog ref={dialog} className="script-compare" aria-labelledby={title}
      onClose={() => { setOpen(false); trigger.current?.focus({ preventScroll: true }); }}>
      <header>
        <h3 id={title}>{comparison.label}</h3>
        <button type="button" className="character-lab-text-button" aria-label="Close comparison"
          onClick={() => dialog.current?.close()}>Close</button>
      </header>
      {open && <ComparisonSheet comparison={comparison} />}
    </dialog>
  </>;
}

function ComparisonSheet({ comparison }: { comparison: ScriptComparison }) {
  const [selected, setSelected] = useState(0);
  const [unavailable, setUnavailable] = useState(false);
  const [playing, setPlaying] = useState<string | null>(null);
  const active = useRef<HTMLAudioElement | null>(null);
  const selectedForm = comparison.forms[selected];

  useEffect(() => () => {
    active.current?.pause();
    active.current = null;
  }, []);

  function pronounce(url: string) {
    active.current?.pause();
    active.current = null;
    setUnavailable(false);
    if (playing === url) { setPlaying(null); return; }
    const clip = new Audio(url);
    active.current = clip;
    setPlaying(url);
    const finish = (failed: boolean) => {
      if (active.current !== clip) return;
      active.current = null;
      setPlaying(null);
      setUnavailable(failed);
    };
    clip.onended = () => finish(false);
    clip.onerror = () => finish(true);
    void clip.play().catch(() => finish(true));
  }

  return <>
    {selectedForm && <div className="script-compare__forms" role="group" aria-label="Choose a stroke guide">
      {comparison.forms.map(({ hanzi, label, strokeCount }, i) =>
        <button key={hanzi} type="button" aria-pressed={selected === i} onClick={() => setSelected(i)}>
          <span>{label}</span>
          <strong lang={i ? "zh-Hant" : "zh-Hans"}>{hanzi}</strong>
          <span>{strokeCount} strokes</span>
        </button>)}
    </div>}
    {comparison.note && <p>{comparison.note}</p>}
    <ul>
      {comparison.examples.map(({simplified, traditional, pinyin, meaning, audio}) =>
        <li key={simplified}>
          <div>
            <strong lang="zh-Hans">{simplified}</strong>
            {traditional !== simplified && <> / <strong lang="zh-Hant">{traditional}</strong></>}
            <span lang="zh-Latn-pinyin">{pinyin}</span>
            <span>{meaning}</span>
          </div>
          {audio && <button type="button" className="character-lab-audio" onClick={() => pronounce(audio)}
            aria-label={(playing === audio ? "Stop " : "Hear ") + simplified + " in Mandarin"}>
            {playing === audio ? <Square aria-hidden="true" size={15} fill="currentColor" /> : <Volume2 aria-hidden="true" size={18} />}
          </button>}
        </li>)}
    </ul>
    {unavailable && <p role="status">The recording couldn’t play. Try again.</p>}
    {selectedForm && <ComparisonGuide key={selectedForm.hanzi} form={selectedForm} />}
  </>;
}

// This read-only player is deliberately separate from the learner’s active pad.
// Switching form discards only this preview, never the strokes in the exercise.
function ComparisonGuide({ form }: { form: ScriptForm }) {
  const { hanzi, strokeDataUrl, strokeCount } = form;
  const [guide, setGuide] = useState<ReturnType<typeof checkComparisonGuide> | "error" | null>(null);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const {signal} = controller;
    async function load() {
      const res = await fetch(strokeDataUrl, { signal, redirect: "error" });
      if (!res.ok) throw new Error("Stroke data unavailable");
      const next = checkComparisonGuide(await res.json(), strokeCount);
      if (!signal.aborted) setGuide(next);
    }
    void load().catch(() => { if (!signal.aborted) setGuide("error"); });
    return () => controller.abort();
  }, [strokeDataUrl, strokeCount, attempt]);

  if (guide === "error") return <div role="status">
    <p>The stroke guide for {hanzi} couldn’t load.</p>
    <button type="button" className="character-lab-text-button"
      onClick={() => { setGuide(null); setAttempt(n => n + 1); }}>Retry stroke guide</button>
  </div>;
  if (!guide) return <div className="char-pad">
    <div className="char-pad__grid" aria-hidden="true" />
    <p className="char-pad__status" role="status">Loading strokes for {hanzi}…</p>
  </div>;
  return <CharacterPracticePad mode="watch" managedFlow character={{hanzi, strokeData: guide}} />;
}
