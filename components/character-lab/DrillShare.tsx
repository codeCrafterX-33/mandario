"use client";

import { useState } from "react";
import { Printer } from "lucide-react";
import { worksheetLocalDay } from "@/lib/worksheet-input";
import { StrokeGifExport } from "./StrokeGifExport";
import { drillHref, drillWorksheetHref, type CharacterDrill } from "@/lib/character-drill";

export function DrillShare({ drill, mode, exportGlyphs }: { drill: CharacterDrill; mode: CharacterDrill["mode"]; exportGlyphs?: readonly string[] }) {
  const [feedback, setFeedback] = useState<"copied" | "manual" | null>(null);
  const path = drillHref(drill.params, mode);
  const worksheet = drillWorksheetHref(drill.params, mode);

  async function share() {
    setFeedback(null);
    const url = new URL(path, window.location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title: drill.title + " · Mandario Character Lab", url });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setFeedback("copied");
    } catch {
      setFeedback("manual");
    }
  }

  return <div className="character-lab-drill-tools">
    <a className="character-lab-secondary character-lab-worksheet-link" href={worksheet} target="_blank" rel="noopener noreferrer"
      onClick={event=>{event.currentTarget.href=worksheet+"&day="+worksheetLocalDay();}}
      aria-label="Print handwriting worksheet (opens in a new tab)"><Printer aria-hidden="true" size={17} /> Print handwriting worksheet</a>
    {exportGlyphs && <StrokeGifExport characters={exportGlyphs} />}
    <button type="button" className="character-lab-text-button" onClick={share}>Share drill</button>
    <a className="character-lab-text-button" href={"mandario://" + path}>Open in Mandario</a>
    {feedback === "copied" && <span role="status">Link copied</span>}
    {feedback === "manual" && <label>Copy this drill link
      <input readOnly value={new URL(path, window.location.origin).href} onFocus={event => event.currentTarget.select()} />
    </label>}
  </div>;
}
