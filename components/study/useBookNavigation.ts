"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type HTMLAttributes } from "react";
import { noteSwipeDirection } from "@/lib/note-pagination";
import { bookSpread, pageAtOffset, type BookSpread } from "@/lib/book-spread";

const wideQuery = "(min-width: 1024px)";
function subscribeLayout(update: () => void) {
  const query = window.matchMedia(wideQuery);
  query.addEventListener("change", update);
  return () => query.removeEventListener("change", update);
}

type Phase = "closed" | "opening" | "open" | "turning" | "closing";

/** The same opening, closing and gesture rules serve notes and lesson revision. */
export function useBookNavigation(offsets: number[]) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [anchor, setAnchor] = useState(0);
  const wide = useSyncExternalStore(subscribeLayout, () => window.matchMedia(wideQuery).matches, () => false);
  const pageCount = offsets.length;
  const [turn, setTurn] = useState<{ from: BookSpread; to: BookSpread; wide: boolean; offsets: number[]; direction: "next" | "previous" } | null>(null);
  const gesture = useRef<{ x: number; y: number; id: number } | null>(null);
  const current = pageAtOffset(offsets, anchor);
  const spread = bookSpread(current, pageCount, wide);
  const busy = phase !== "open" && phase !== "closed";
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function open() {
    setAnchor(0);
    setTurn(null);
    setPhase(reduced() ? "open" : "opening");
  }
  function navigate(next: number) {
    if (phase !== "open" || !Number.isSafeInteger(next)) return;
    if (next < 0) { setPhase(reduced() ? "closed" : "closing"); return; }
    if (next >= pageCount || next === current) return;
    const to = bookSpread(next, pageCount, wide);
    setAnchor(offsets[next]);
    if (!reduced() && to.first !== spread.first) {
      setTurn({ from: spread, to, wide, offsets, direction: next > current ? "next" : "previous" });
      setPhase("turning");
    }
  }
  useEffect(() => {
    if (!busy) return;
    const timeout = window.setTimeout(() => setPhase(phase === "closing" ? "closed" : "open"), 1350);
    return () => window.clearTimeout(timeout);
  }, [busy, phase]);

  const swipeHandlers: HTMLAttributes<HTMLElement> = {
    style: { touchAction: "pan-y pinch-zoom" },
    onPointerDown(event) {
      if (phase !== "open" || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("a, button, input, textarea, select, summary")) return;
      gesture.current = { x: event.clientX, y: event.clientY, id: event.pointerId };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerCancel() { gesture.current = null; },
    onPointerUp(event) {
      const start = gesture.current;
      gesture.current = null;
      if (!start || start.id !== event.pointerId) return;
      const step = noteSwipeDirection(start, { x: event.clientX, y: event.clientY });
      if (step) { window.getSelection()?.removeAllRanges(); navigate(step > 0 ? spread.next : spread.previous); }
    },
  };
  return { current, spread, wide, busy, opened: phase !== "closed", closing: phase === "closing", turn: phase === "turning" && turn?.wide === wide && turn.offsets === offsets ? turn : null, open, navigate, swipeHandlers };
}
