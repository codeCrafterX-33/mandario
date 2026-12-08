"use client";

import type { BookSpread } from "@/lib/book-spread";

export function BookPager({ spread, count, busy, onNavigate, label }: { spread: BookSpread; count: number; busy: boolean; onNavigate: (page: number) => void; label: string }) {
  return <>
    <nav aria-label={label} className="mt-5 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 border-t border-[#d9ccb5] pt-4">
      <button type="button" disabled={busy} onClick={() => onNavigate(spread.previous)} className="min-h-11 justify-self-start rounded-lg border border-[#cdbfa9] px-3 text-sm font-semibold disabled:opacity-40">{spread.first === 0 ? "← Close" : "← Previous"}</button>
      <span role="status" aria-live="polite" className="whitespace-nowrap text-xs font-semibold text-zinc-600 sm:text-sm">{spread.first === spread.last ? `Page ${spread.first + 1}` : `Pages ${spread.first + 1}–${spread.last + 1}`} of {Math.max(1, count)}</span>
      <button type="button" disabled={busy || !count || spread.next >= count} onClick={() => onNavigate(spread.next)} className="min-h-11 justify-self-end rounded-lg border border-[#cdbfa9] px-3 text-sm font-semibold disabled:opacity-40">Next →</button>
    </nav>
    <p className="mt-3 text-center text-xs text-zinc-500">Swipe or drag left and right to turn pages.</p>
  </>;
}
