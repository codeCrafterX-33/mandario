"use client";

import type Writer from "hanzi-writer";
import type { QuizOptions } from "hanzi-writer";
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";

import { normalizeStrokes, resultForPad, shouldAutoScore, type LocalStrokeData, type PadMode, type PadResult } from "@/lib/character-practice-pad";
import { buildXray, inspectXray, type XrayControl, type XraySelection } from "@/lib/character-xray";
import { StrokeXrayLayer } from "./StrokeXrayLayer";

export type CharacterPracticePadProps = {
  character: { hanzi: string; strokeData?: LocalStrokeData | null; strokeDataUrl?: string; paths?: readonly string[] };
  mode: PadMode;
  onComplete?: (result: PadResult) => void;
  onAvailabilityChange?: (available: boolean) => void;
  managedFlow?: boolean;
  caption?: ReactNode;
};

const SIZE = 280;
const GUIDE_COLOR = "#8a8778";
const pointOnPad = (node: Element, clientX: number, clientY: number) => {
  const rect = node.getBoundingClientRect();
  return { x: (clientX - rect.left) * SIZE / rect.width, y: (clientY - rect.top) * SIZE / rect.height };
};

/** Writer 3.x attaches anonymous end handlers to document with no teardown API.
 * Scope its input adapter to this SVG and use pointer capture for pen, mouse and touch. */
function scopedWriter(Base: typeof Writer, signal: AbortSignal, setDrawing: (active: boolean) => void) {
  return class PadWriter extends Base {
    override _setupListeners() {
      const target = this.target;
      const svg = target.node;
      let active: number | null = null;
      const bound = (e: PointerEvent) => ({
        preventDefault: () => e.preventDefault(),
        getPoint: () => pointOnPad(svg, e.clientX, e.clientY),
      });
      target.addPointerStartListener = cb => svg.addEventListener("pointerdown", e => {
        if (!e.isPrimary || e.button !== 0 || active !== null) return;
        active = e.pointerId;
        svg.setPointerCapture(active);
        setDrawing(true);
        cb(bound(e));
      }, { signal });
      target.addPointerMoveListener = cb => svg.addEventListener("pointermove", e => {
        if (active === e.pointerId) cb(bound(e));
      }, { signal });
      target.addPointerEndListener = cb => {
        const finish = (e: PointerEvent) => {
          if (e.pointerId !== active) return;
          active = null;
          setDrawing(false);
          cb();
        };
        svg.addEventListener("pointerup", finish, { signal });
        svg.addEventListener("lostpointercapture", finish, { signal });
      };
      super._setupListeners();
    }
  };
}

async function loadStrokes(data: LocalStrokeData | null | undefined, url: string | undefined, signal: AbortSignal) {
  if (data) return normalizeStrokes(data);
  if (!url || !/^\/character-lab\/strokes\/[\da-f]+\.json$/i.test(url)) return null;
  const response = await fetch(url, { signal, redirect: "error" });
  return response.ok ? normalizeStrokes(await response.json()) : null;
}

export function CharacterPracticePad(props: CharacterPracticePadProps) {
  return <PadAttempt key={props.character.hanzi + ":" + props.mode} {...props} />;
}

function PadAttempt({ character: { hanzi, strokeData, strokeDataUrl }, mode, onComplete, onAvailabilityChange, managedFlow = false, caption }: CharacterPracticePadProps) {
  const host = useRef<HTMLDivElement>(null);
  const writer = useRef<Writer | null>(null);
  const beginQuiz = useRef<(() => Promise<void>) | null>(null);
  const callback = useRef({ onComplete, onAvailabilityChange });
  const delivered = useRef(false);
  const drawing = useRef(false);
  const [ready, setReady] = useState<"loading" | "ready" | "unavailable">("loading");
  const [paper, setPaper] = useState(false);
  const [total, setTotal] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [misses, setMisses] = useState(0);
  const [hinted, setHinted] = useState(false);
  const [notice, setNotice] = useState("");
  const [done, setDone] = useState(false);
  const [play, setPlay] = useState<"idle" | "playing" | "paused" | "played" | "step">("idle");
  const [nextStep, setNextStep] = useState(0);
  const [inkVersion, setInkVersion] = useState(0);
  const description = useId();
  const gridId = useId();
  const free = ready === "unavailable" || paper;
  const usable = ready === "ready" && !paper;
  const watch = mode === "watch";
  const [xray, setXray] = useState<ReturnType<typeof buildXray>>(null);
  const [selection, setSelection] = useState<XraySelection | null>(null);
  const { frame, controls: [guideToggle, ...options], steps } = inspectXray(usable ? xray : null, play, selection);

  useEffect(() => { callback.current = { onComplete, onAvailabilityChange }; }, [onComplete, onAvailabilityChange]);
  useEffect(() => { callback.current.onAvailabilityChange?.(usable); }, [usable]);

  useEffect(() => {
    const node = host.current;
    if (!node || paper) return;
    const controller = new AbortController();
    const { signal } = controller;
    let instance: Writer | null = null;
    async function setup() {
      const [module, data] = await Promise.all([import("hanzi-writer"), loadStrokes(strokeData, strokeDataUrl, signal)]);
      if (signal.aborted) return;
      if (!data) throw Error("Missing stroke medians");
      const BoundWriter = scopedWriter(module.default, signal, active => { drawing.current = active; });
      instance = new BoundWriter(node!, {
        width: SIZE, height: SIZE, padding: 21,
        charDataLoader: () => data, showCharacter: false, showOutline: mode !== "memory",
        strokeColor: "#204b4b", outlineColor: GUIDE_COLOR, drawingColor: "#9b452f",
        highlightColor: "#b25a35", drawingWidth: 7, strokeAnimationSpeed: 0.9, delayBetweenStrokes: 370,
        highlightOnComplete: false, showHintAfterMisses: false, markStrokeCorrectAfterMisses: false,
        acceptBackwardsStrokes: false,
      });
      const svg = instance.target.node;
      svg.setAttribute("viewBox", "0 0 " + SIZE + " " + SIZE);
      svg.setAttribute("width", "100%");
      svg.setAttribute("height", "100%");
      svg.style.display = "block";
      await instance.setCharacter(hanzi);
      if (signal.aborted) return;
      setTotal(data.strokes.length);
      setXray(buildXray(mode, data));
      writer.current = instance;

      const options: Partial<QuizOptions> = {
        onMistake({ strokeNum, isBackwards }) {
          if (signal.aborted) return;
          setMisses(n => n + 1);
          setNotice(isBackwards ? "Right shape. Try that stroke in the other direction." : "Try stroke " + (strokeNum + 1) + " again.");
        },
        onCorrectStroke({ strokeNum }) {
          if (signal.aborted) return;
          setCorrect(strokeNum + 1);
          setNotice("");
        },
        onComplete() {
          if (!signal.aborted) { setDone(true); setNotice(""); }
        },
      };
      beginQuiz.current = async () => { await instance?.quiz(options); };
      if (mode !== "watch") await beginQuiz.current();
      if (!signal.aborted) setReady("ready");
    }
    void setup().catch(() => { if (!signal.aborted) setReady("unavailable"); });
    return () => {
      controller.abort();
      drawing.current = false;
      writer.current = null;
      beginQuiz.current = null;
      if (instance) {
        instance.cancelQuiz();
        // Stop animation work even if the learner leaves a paused demo.
        void instance.resumeAnimation().then(() => instance?.hideCharacter({ duration: 0 })).catch(() => {});
      }
      node.replaceChildren();
    };
  }, [hanzi, strokeData, strokeDataUrl, mode, paper]);

  useEffect(() => {
    if (!shouldAutoScore(managedFlow, mode, usable, done) || delivered.current) return;
    delivered.current = true;
    callback.current.onComplete?.(resultForPad(mode, true, misses, hinted));
  }, [managedFlow, mode, usable, done, misses, hinted]);

  function finish() {
    if (delivered.current || (!watch && !free && !done)) return;
    delivered.current = true;
    callback.current.onComplete?.(resultForPad(mode, usable && done, misses, hinted));
  }
  function togglePlay() {
    const active = writer.current;
    if (!active) return;
    if (play === "paused") { void active.resumeAnimation(); setPlay("playing"); return; }
    if (play === "playing") { void active.pauseAnimation(); setPlay("paused"); return; }
    setPlay("playing");
    setNextStep(0);
    void active.animateCharacter({ onComplete: ({ canceled }) => {
      if (!canceled && active === writer.current) setPlay("played");
    } });
  }
  function step() {
    const active = writer.current;
    if (!active) return;
    const index = nextStep % total;
    setPlay("step");
    setNotice("Stroke " + (index + 1) + " of " + total + ".");
    void active.hideCharacter({ duration: 0 }).then(() => active.highlightStroke(index)).then(() => {
      if (active === writer.current) { setNextStep(index + 1); setPlay("idle"); }
    });
  }
  function hint() {
    setHinted(true);
    setNotice("Follow the highlighted direction for stroke " + (correct + 1) + ".");
    void writer.current?.highlightStroke(correct);
  }
  function clear() {
    setCorrect(0); setDone(false); setNotice("Grid cleared. Start with the first stroke.");
    setInkVersion(n => n + 1);
    if (!free) void beginQuiz.current?.();
    // Clearing the surface never clears hints or misses on this attempt.
  }

  const status = free ? (paper ? "Paper practice is ungraded." : "Stroke checking is unavailable. You can still practise, but this won't count as a writing result.")
    : !usable ? "Preparing your writing grid…"
    : done ? (mode === "trace" ? "Trace complete. Try the character from memory next." : "Character complete.")
    : notice || (watch ? "Watch the whole character or examine one stroke at a time." : "Stroke " + Math.min(correct + 1, total) + " of " + total + (mode === "trace" ? ". Follow the outline." : ". Write from memory."));

  function inspectionButton(control: XrayControl, target?: string) {
    return <button type="button" key={control.label} aria-pressed={control.pressed} aria-controls={target} disabled={control.disabled}
      className={control.pressed ? "char-pad__action char-pad__action--primary" : "char-pad__action"}
      onClick={() => { if (!drawing.current) setSelection(control.next); }}>
      {target ? <span>Stroke order <span style={{ whiteSpace: "nowrap" }}>X-ray</span></span> : control.label}
    </button>;
  }

  return <div className="char-pad">
    <div id={gridId} className="char-pad__grid" role="group" aria-label={frame ? "Stroke order guide" : "Character writing grid"} aria-describedby={description}
      style={{ aspectRatio: "1", position: "relative", width: "100%" }}>
      <div aria-hidden="true" style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
        <svg viewBox="0 0 280 280" width="100%" height="100%" fill="none" stroke="currentColor" opacity=".18" strokeDasharray="4 5" aria-hidden="true"><path d="M0 0l280 280M280 0L0 280M0 140h280M140 0v280" /></svg>
      </div>
      <div ref={host} className="char-pad__surface" aria-hidden="true"
        style={{ position: "absolute", inset: 0, touchAction: watch ? "auto" : "none", display: free ? "none" : undefined,
          visibility: frame ? "hidden" : undefined }} />
      {frame && <StrokeXrayLayer frame={frame} />}
      {free && <FreeGrid key={inkVersion} hanzi={hanzi} showReference={mode !== "memory" || hinted} />}
    </div>
    {mode !== "memory" && caption}
    {guideToggle && inspectionButton(guideToggle, gridId)}
    <p id={description} className="char-pad__status" role="status">{frame?.status ?? status}
      {!frame && usable && !watch && !done && hinted ? " Hint used." : ""}
    </p>
    <div className="char-pad__controls">
      {options.map(control => inspectionButton(control))}
      {steps.length > 0 && <div className="char-pad__controls">{steps.map(control => inspectionButton(control))}</div>}
      {watch && usable && !frame && <>
        <button type="button" className="char-pad__action" disabled={play === "step"} onClick={togglePlay}>
          {play === "paused" ? "Resume" : play === "playing" ? "Pause" : play === "played" ? "Replay strokes" : "Play strokes"}
        </button>
        <button type="button" className="char-pad__action" disabled={play === "playing" || play === "paused" || play === "step"} onClick={step}>
          {nextStep > 0 && nextStep % total === 0 ? "Repeat first stroke" : "Show stroke " + (nextStep % total + 1)}
        </button>
      </>}
      {!frame && !watch && usable && !done && <button type="button" className="char-pad__action" onClick={hint}>Hint: show next stroke</button>}
      {!watch && free && mode === "memory" && !hinted && <button type="button" className="char-pad__action" onClick={() => setHinted(true)}>Reveal reference</button>}
      {!frame && !watch && (usable || free) && <button type="button" className="char-pad__action" onClick={clear}>{done ? "Write again" : "Clear grid"}</button>}
      {!frame && !managedFlow && ((watch && (usable || free)) || done || free) && <button type="button" className="char-pad__action char-pad__action--primary" onClick={finish}>
        {watch ? "Continue to tracing" : free ? "Continue ungraded" : mode === "trace" ? "Write from memory" : "Continue"}
      </button>}
    </div>
    {!frame && !watch && !free && !done && <button type="button" className="char-pad__aux" onClick={() => { setPaper(true); setNotice(""); }}>Practise on paper instead</button>}
  </div>;
}

function FreeGrid({ hanzi, showReference }: { hanzi: string; showReference: boolean }) {
  const layer = useRef<SVGGElement>(null);
  const drawing = useRef<{ id: number; line: SVGPolylineElement } | null>(null);
  function append(e: ReactPointerEvent<SVGSVGElement>, line: SVGPolylineElement) {
    const p = pointOnPad(e.currentTarget, e.clientX, e.clientY);
    const point = e.currentTarget.createSVGPoint();
    point.x = p.x; point.y = p.y;
    line.points.appendItem(point);
  }
  function down(e: ReactPointerEvent<SVGSVGElement>) {
    if (!e.isPrimary || e.button !== 0 || drawing.current || !layer.current) return;
    const line = document.createElementNS("http://www.w3.org/2000/svg", "polyline");
    layer.current.appendChild(line); append(e, line);
    drawing.current = { id: e.pointerId, line };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  return <svg className="char-pad__fallback" aria-hidden="true" viewBox="0 0 280 280"
    style={{ width: "100%", height: "100%", position: "absolute", inset: 0, touchAction: "none" }}
    onPointerDown={down} onPointerMove={e => { if (drawing.current?.id === e.pointerId) append(e, drawing.current.line); }}
    onLostPointerCapture={e => { if (drawing.current?.id === e.pointerId) drawing.current = null; }}>
    {showReference && <text className="char-pad__reference" lang="zh-Hans" x="140" y="155" textAnchor="middle" dominantBaseline="central" fontSize="190" fill={GUIDE_COLOR}>{hanzi}</text>}
    <g ref={layer} stroke="#9b452f" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}
