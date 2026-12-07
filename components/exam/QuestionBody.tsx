import React from "react";
import { HanziText } from "./HanziText";
import type { QuestionPresentation } from "@/lib/hsk-paper";

export function QuestionBody({ presentation, showPinyin = true }: { presentation: QuestionPresentation; showPinyin?: boolean }) {
  if (!presentation.body) return null;
  return <div className="mt-5 space-y-6">
    <div className="rounded-2xl bg-paper p-4 sm:p-6"><HanziText showPinyin={showPinyin} segments={presentation.body} /></div>
    {presentation.statement && <div className="border-l-2 border-zinc-300 pl-4"><p className="mb-2 text-xs font-bold uppercase tracking-wide text-zinc-500">{/true or false/i.test(presentation.part) ? "Statement · True or false?" : "Question"}</p><HanziText showPinyin={showPinyin} segments={presentation.statement} /></div>}
  </div>;
}
