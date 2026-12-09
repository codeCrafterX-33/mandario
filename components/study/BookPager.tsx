"use client";

import type { BookSpread } from "@/lib/book-spread";
import { useId, useState } from "react";

export function BookPager({ spread, count, busy, onNavigate, label, id, visible = true }: { spread: BookSpread; count: number; busy: boolean; onNavigate: (page: number) => void; label: string; id: string; visible?: boolean }) {
  const [hintsVisible, setHintsVisible] = useState(true);
  const hintsId = useId();
  return <div id={id} hidden={!visible}>
    <nav aria-label={label} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-[#d9ccb5] pt-2">
      <button type="button" disabled={busy} onClick={() => onNavigate(spread.previous)} className="min-h-11 justify-self-start rounded-lg border border-[#cdbfa9] px-3 text-sm font-semibold disabled:opacity-40">{spread.first === 0 ? "← Close" : "← Previous"}</button>
      <div className="flex flex-col items-center">
        <span role="status" aria-live="polite" className="whitespace-nowrap text-xs font-semibold text-zinc-600 sm:text-sm">{spread.first === spread.last ? `Page ${spread.first + 1}` : `Pages ${spread.first + 1}–${spread.last + 1}`} of {Math.max(1, count)}</span>
        <button type="button" aria-expanded={hintsVisible} aria-controls={hintsId} onClick={() => setHintsVisible(value => !value)} className="min-h-11 px-2 text-xs text-emerald-900 underline underline-offset-4">{hintsVisible ? "Hide hints" : "Show hints"}</button>
      </div>
      <button type="button" disabled={busy || !count || spread.next >= count} onClick={() => onNavigate(spread.next)} className="min-h-11 justify-self-end rounded-lg border border-[#cdbfa9] px-3 text-sm font-semibold disabled:opacity-40">Next →</button>
    </nav>
    <p id={hintsId} hidden={!hintsVisible} className="mt-3 text-center text-xs leading-relaxed text-zinc-500">Swipe or drag left and right to turn pages. Tap the ribbon to bookmark your place on this device; the book will reopen there. Tap it again to remove the bookmark.</p>
  </div>;
}
