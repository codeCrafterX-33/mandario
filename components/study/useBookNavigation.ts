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
export function useBookNavigation(
  offsets: number[],
  bookmarkKey: string,
  bookmarkStore?: Pick<Storage, "getItem" | "setItem" | "removeItem">,
) {
  const [phase, setPhase] = useState<Phase>("closed");
  const storageKey = `mandario:book-bookmark:${bookmarkKey}`;
  const [bookmark, setBookmark] = useState<number | null>(null);
  useEffect(() => {
    try {
      const saved = (bookmarkStore ?? localStorage).getItem(storageKey);
      const value = saved === null ? NaN : Number(saved);
      setBookmark(Number.isFinite(value) && value >= 0 && value <= Number.MAX_SAFE_INTEGER ? value : null);
    } catch { setBookmark(null); }
  }, [storageKey, bookmarkStore]);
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
    setAnchor(bookmark ?? 0);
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

  const bookmarked = bookmark !== null && bookSpread(pageAtOffset(offsets, bookmark), pageCount, wide).first === spread.first;
  function toggleBookmark() {
    const value = bookmarked ? null : offsets[current];
    if (value === undefined) return;
    try {
      const storage = bookmarkStore ?? localStorage;
      if (value === null) storage.removeItem(storageKey);
      else storage.setItem(storageKey, String(value));
    } catch { return; }
    setBookmark(value);
  }

  const swipeSurface = useRef<HTMLDivElement>(null);
  const finishSwipe = useRef<(step: -1 | 1) => void>(() => {});
  finishSwipe.current = step => navigate(step > 0 ? spread.next : spread.previous);
  useEffect(() => {
    const surface = swipeSurface.current;
    if (!surface || phase !== "open") return;
    let start: { x: number; y: number } | null = null;
    let horizontal = false;
    function begin(event: TouchEvent) {
      const finger = event.touches[0];
      start = event.touches.length === 1 && !(event.target as Element).closest("a, button, input, textarea, select, summary")
        ? { x: finger.clientX, y: finger.clientY } : null;
      horizontal = false;
    }
    function move(event: TouchEvent) {
      if (!start || event.touches.length !== 1) { start = null; return; }
      const finger = event.touches[0];
      const dx = Math.abs(finger.clientX - start.x);
      const dy = Math.abs(finger.clientY - start.y);
      if (!horizontal && Math.max(dx, dy) >= 8) {
        if (dx <= dy * 1.5) { start = null; return; }
        horizontal = true;
      }
      if (horizontal && event.cancelable) event.preventDefault();
    }
    function end(event: TouchEvent) {
      if (start && horizontal) {
        const finger = event.changedTouches[0];
        const step = noteSwipeDirection(start, { x: finger.clientX, y: finger.clientY });
        if (step) finishSwipe.current(step);
      }
      start = null;
    }
    surface.addEventListener("touchstart", begin, { passive: true });
    surface.addEventListener("touchmove", move, { passive: false });
    surface.addEventListener("touchend", end);
    const cancel = () => { start = null; };
    surface.addEventListener("touchcancel", cancel);
    return () => {
      surface.removeEventListener("touchstart", begin);
      surface.removeEventListener("touchmove", move);
      surface.removeEventListener("touchend", end);
      surface.removeEventListener("touchcancel", cancel);
    };
  }, [phase]);

  const swipeHandlers: HTMLAttributes<HTMLElement> = {
    style: { touchAction: "pan-y pinch-zoom" },
    onPointerDown(event) {
      if (event.pointerType === "touch" || phase !== "open" || !event.isPrimary || event.button !== 0 || (event.target as Element).closest("a, button, input, textarea, select, summary")) return;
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
  function finishTurn() {
    setPhase(currentPhase => currentPhase === "turning" ? "open" : currentPhase);
  }

  return { current, spread, wide, swipeSurface, bookmarked, toggleBookmark, busy, opened: phase !== "closed", closing: phase === "closing", turn: phase === "turning" && turn?.wide === wide && turn.offsets === offsets ? turn : null, open, navigate, finishTurn, swipeHandlers };
}
