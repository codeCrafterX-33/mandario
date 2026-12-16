"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowDownRight, Minus, Square, Volume2 } from "lucide-react";
import { stopAudioElement } from "@/components/exam/AudioPromptPlayer";
import {
  createToneDrill, promptLabel, toneChoices, toneFeedback, toneStorageKey,
  type ToneDrillView, type ToneRecorder,
} from "@/lib/tone-contrast";

// Unlike word lookup, a tone test must never switch to an unreviewed voice.
export const playRecording: ToneRecorder = (url, ended, failed) => {
  const audio = new Audio(url);
  let active = true;
  const timeout = setTimeout(fail, 15_000);
  function stop() {
    active = false;
    clearTimeout(timeout);
    audio.onended = audio.onerror = null;
    stopAudioElement(audio);
  }
  function fail() {
    if (!active) return;
    stop();
    failed();
  }
  audio.onended = () => { if (active) { stop(); ended(); } };
  audio.onerror = fail;
  try { void audio.play().catch(fail); } catch { fail(); }
  return stop;
};

export function ToneContrast({ accountId }: { accountId: string }) {
  const [view, setView] = useState<ToneDrillView | null>(null);
  const [drill] = useState(() => {
    const key = toneStorageKey(accountId);
    return createToneDrill({
      read: () => localStorage.getItem(key),
      save: data => localStorage.setItem(key, data),
      play: playRecording,
    }, setView);
  });
  useEffect(() => {
    void drill.open();
    const pause = () => { if (document.hidden) drill.interrupt(); };
    document.addEventListener("visibilitychange", pause);
    return () => { document.removeEventListener("visibilitychange", pause); drill.close(); };
  }, [drill]);
  return <ToneSheet view={view} drill={drill} />;
}

export function ToneSheet({ view, drill }: { view: ToneDrillView | null; drill: ReturnType<typeof createToneDrill> }) {
  const focus = useRef<HTMLHeadingElement>(null);
  const previous = useRef("");
  const screen = view && [view.reviewing, view.step, !!view.answer, !!view.summary].join(":");
  useEffect(() => {
    if (!screen) return;
    if (previous.current && previous.current !== screen) focus.current?.focus();
    previous.current = screen;
  }, [screen]);

  if (!view) return (
    <div className="tone-sheet tone-loading" role="status" aria-busy="true" aria-label="Loading tone practice">
      <span /><span /><span />
      <div className="tone-pair"><span /><span /></div>
    </div>
  );
  const { answer, summary, playing } = view;
  return (
    <section className="tone-sheet" aria-label="First and fourth tones"
      onKeyDown={event => {
        if (event.metaKey || event.ctrlKey || event.altKey || event.repeat || !view.heard) return;
        if (event.key === "1" || event.key === "4") drill.choose(event.key === "1" ? 1 : 4);
      }}>
      {summary ? <>
        <h2 tabIndex={-1} ref={focus}>{summary.first} of {summary.total} correct on the first try</h2>
        {summary.retry !== null && <p>Missed sounds: {summary.retry} of {summary.missed} correct on the latest retry.</p>}
        {summary.missed > 0 && <button type="button" className="tone-action" onClick={drill.retry}>
          Practise missed sounds ({summary.missed})
        </button>}
        <button type="button" className={summary.missed ? "character-lab-text-button" : "tone-action"}
          onClick={drill.restart}>New round</button>
      </> : <>
        <p className="tone-position">{view.reviewing ? "Missed sounds" : "Listening"} · {view.step} of {view.count}</p>
        <h2 tabIndex={-1} ref={focus}>{answer
          ? toneFeedback(answer).result
          : "Which tone do you hear?"}</h2>
        {answer ? <p role="status">{toneFeedback(answer).cue}</p> : (
          <button type="button" className="tone-action" onClick={() => playing ? drill.interrupt() : drill.play()}>
            {playing ? <Square aria-hidden size={18} /> : <Volume2 aria-hidden size={20} />}
            {promptLabel(view)}
          </button>
        )}
        {view.error && <p className="tone-alert" role="alert">The recording couldn’t play. Check your connection and try again.</p>}
        <div className="tone-pair">
          {toneChoices.map(({ tone, label, shape }, index) => {
            const take = answer?.pair[index];
            const target = answer?.item.tone === tone;
            const active = playing === tone;
            return (
              <button type="button" key={tone} className="tone-choice" data-heard={target || undefined}
                disabled={!answer && !view.heard}
                aria-keyshortcuts={answer ? undefined : String(tone)}
                onClick={() => answer ? active ? drill.interrupt() : drill.play(tone) : drill.choose(tone)}>
                <span className="tone-contour">
                  {tone === 1 ? <Minus aria-hidden /> : <ArrowDownRight aria-hidden />}
                  {label}
                </span>
                {take ? <>
                  <span className="tone-glyph" lang="zh-Hans">{take.hanzi}</span>
                  <span className="tone-reading">{take.pinyin}</span>
                  <span>{take.meaning}</span>
                  <span className="tone-hear">
                    {active ? <Square size={16} aria-hidden /> : <Volume2 size={18} aria-hidden />}
                    {active ? "Stop audio" : target ? "Replay" : "Compare"}
                  </span>
                </> : <span>{shape}</span>}
              </button>
            );
          })}
        </div>
        {answer ? (
          <button type="button" className="tone-action" onClick={drill.next}>
            {view.step === view.count ? "See results" : "Next sound"}
          </button>
        ) : <p className="tone-hint" role="status">
          {view.heard ? "Choose a tone or press 1 or 4." : "Listen first. Then choose the pitch you heard."}
        </p>}
      </>}
      {view.storageError && <p role="status" className="tone-alert">This browser can’t save your place. You can still finish this round.</p>}
    </section>
  );
}
