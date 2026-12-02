"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { HskLevelArt } from "./HskLevelArt";
import "./hsk-depth.css";

const tiers = ["Foundation", "Elementary", "Intermediate", "Upper intermediate", "Advanced", "Mastery"];
const hanzi = ["一", "二", "三", "四", "五", "六"];
const wrap = (n: number) => ((n % 6) + 6) % 6;
const stops = {
  x: [117, 73, 48, 32, 21, 12, 5],
  y: [59, 52, 48, 45, 43, 42, 41],
  scale: [1.35, 1, .72, .53, .39, .28, .18],
  blur: [0, 0, 1, 3, 5, 8, 12],
  opacity: [0, 1, 1, 1, .8, .45, 0],
};

export function HskDepthExplorer({ active, onLevelChange }: { active: number; onLevelChange: (level: number) => void }) {
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const books = useRef<Array<HTMLButtonElement | null>>([]);
  const position = useRef(active);
  const target = useRef(active);
  const drag = useRef<{ id: number; x: number; start: number; moved: boolean } | null>(null);
  const wake = useRef<() => void>(() => {});
  const select = (index: number) => {
    const current = Math.round(target.current);
    let delta = wrap(index - current);
    if (delta > 3) delta -= 6;
    target.current = current + delta;
    wake.current();
  };
  const activateBook = (index: number) => {
    const settled = Math.abs(position.current - target.current) < .01;
    if (settled && wrap(Math.round(position.current)) === index) {
      router.push(`/hsk-exams/level-${index + 1}`);
    } else {
      select(index);
    }
  };
  const step = (direction: number) => { target.current = Math.round(target.current) + direction; wake.current(); };

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0, last = 0, wheelTimer: ReturnType<typeof setTimeout>;
    const paint = (now: number) => {
      frame = 0;
      const dt = Math.min(50, now - last || 16);
      last = now;
      position.current = motion.matches ? target.current : position.current + (target.current - position.current) * (1 - Math.exp(-dt * .0072));
      if (Math.abs(target.current - position.current) < .0004) position.current = target.current;
      const p = position.current;
      books.current.forEach((book, i) => {
        if (!book) return;
        let depth = wrap(i - p);
        if (depth > 5) depth -= 6;
        const k = depth + 1, a = Math.floor(k), b = Math.min(6, a + 1), t = k - a;
        const mix = (values: number[]) => values[a] + (values[b] - values[a]) * t;
        book.style.left = `${mix(stops.x)}%`;
        book.style.top = `${mix(stops.y)}%`;
        book.style.transform = `translate(-50%, -50%) scale(${mix(stops.scale)}) rotate(-7deg)`;
        book.style.filter = `blur(${mix(stops.blur)}px)`;
        book.style.opacity = `${mix(stops.opacity)}`;
        book.style.zIndex = `${100 - Math.round(depth * 10)}`;
        book.style.pointerEvents = depth > 4.5 || depth < -.7 ? "none" : "auto";
      });
      onLevelChange(wrap(Math.round(p)));
      if (position.current !== target.current) frame = requestAnimationFrame(paint);
    };
    const start = () => { if (!frame) { last = performance.now(); frame = requestAnimationFrame(paint); } };
    wake.current = start;
    const wheel = (event: WheelEvent) => {
      // Keep vertical page scrolling available; horizontal gestures explore the levels.
      if (Math.abs(event.deltaX) <= Math.abs(event.deltaY) && !event.shiftKey) return;
      event.preventDefault();
      target.current += Math.max(-120, Math.min(120, event.deltaX || event.deltaY)) / 420;
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => { target.current = Math.round(target.current); start(); }, 150);
      start();
    };
    element.addEventListener("wheel", wheel, { passive: false });
    start();
    return () => { cancelAnimationFrame(frame); clearTimeout(wheelTimer); element.removeEventListener("wheel", wheel); wake.current = () => {}; };
  }, [onLevelChange]);

  return <div className="hsk-depth">
    <div className="hsk-depth-stage" ref={stage} tabIndex={0} aria-label="HSK level explorer. Drag horizontally or use arrow keys."
      onKeyDown={event => { if (["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"].includes(event.key)) { event.preventDefault(); step(event.key === "ArrowRight" || event.key === "ArrowDown" ? 1 : -1); } }}
      onPointerDown={event => { if (event.button !== 0) return; drag.current = { id: event.pointerId, x: event.clientX, start: target.current, moved: false }; }}
      onPointerMove={event => { const d = drag.current; if (!d || d.id !== event.pointerId) return; const dx = event.clientX - d.x; if (Math.abs(dx) > 6) { d.moved = true; event.currentTarget.setPointerCapture(event.pointerId); } if (d.moved) { target.current = d.start + dx / Math.max(150, event.currentTarget.clientWidth * .2); wake.current(); } }}
      onPointerUp={event => { const d = drag.current; if (!d) return; if (d.moved) { target.current = Math.round(target.current); wake.current(); } else { const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-level]"); if (button) activateBook(Number(button.dataset.level)); } drag.current = null; }}
      onPointerCancel={() => { drag.current = null; target.current = Math.round(target.current); wake.current(); }}>
      <div className="hsk-depth-intro"><span>FIND YOUR NEXT CHALLENGE</span><p>Six levels.<br />One way forward.</p></div>
      {tiers.map((tier, i) => <button type="button" data-level={i} key={tier} className="hsk-depth-book" ref={el => { books.current[i] = el; }} aria-label={`${active === i ? "Open" : "Explore"} HSK ${i + 1}: ${tier}`} aria-pressed={active === i}
        onClick={event => { if (event.detail === 0) activateBook(i); }}>
        <span className="hsk-depth-book-brand">MANDARIO / EXAM STUDIO</span>
        <div className="hsk-depth-art"><HskLevelArt level={i + 1} /></div>
        <span className="hsk-depth-hanzi" aria-hidden="true">{hanzi[i]}</span>
        <strong>HSK {i + 1}</strong><span className="hsk-depth-tier">{tier}</span><span className="hsk-depth-book-foot">汉语水平考试 <span>0{i + 1}</span></span>
      </button>)}
      <div className="hsk-depth-controls"><span aria-live="polite">LEVEL <b>0{active + 1}</b> / 06</span><div><button type="button" aria-label="Previous HSK level" onClick={() => step(-1)}><ArrowLeft size={20} /></button><button type="button" aria-label="Next HSK level" onClick={() => step(1)}><ArrowRight size={20} /></button></div></div>
    </div>
    <aside className="hsk-depth-level" aria-label="Selected HSK level">
      <span>YOUR NEXT CHALLENGE</span>
      <div key={active} className="hsk-depth-level-copy"><span className="hsk-depth-level-number">0{active + 1}</span><h3>HSK {active + 1}</h3><p>{tiers[active]}</p></div>
      <Link href={`/hsk-exams/level-${active + 1}`} prefetch={false}>View HSK {active + 1} exams <ArrowRight size={18} /></Link>
      <p className="hsk-depth-level-help">Drag, scroll horizontally, or use the arrow keys to explore all six levels.</p>
    </aside>
    <nav className="hsk-depth-tabs" aria-label="Choose HSK level">{tiers.map((tier, i) => <button type="button" key={tier} aria-pressed={active === i} onClick={() => select(i)}>HSK {i + 1}<span>{tier}</span></button>)}</nav>
  </div>;
}
