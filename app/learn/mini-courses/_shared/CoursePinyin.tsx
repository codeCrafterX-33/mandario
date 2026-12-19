"use client";

import { type ReactNode, useState } from "react";
import { PinyinProvider } from "@/components/learn/steps/shared";

export function CoursePinyin({ children, backLink }: { children: ReactNode; backLink: ReactNode }) {
  const [showPinyin, setShowPinyin] = useState(true);

  const [showEnglish, setShowEnglish] = useState(true);

  return (
    <PinyinProvider showPinyin={showPinyin}>
      <div data-english={showEnglish ? "on" : "off"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {backLink}
        <div className="flex flex-wrap gap-2">
        <button
          type="button"
          role="switch"
          aria-label="Pinyin"
          aria-checked={showPinyin}
          className="learn-pinyin-toggle min-h-11 motion-reduce:transition-none"
          onClick={() => setShowPinyin((show) => !show)}
        >
          <span className="learn-pinyin-dot" aria-hidden="true" />
          Pinyin: {showPinyin ? "On" : "Off"}
        </button>
        <button
          type="button"
          role="switch"
          aria-label="English meanings"
          aria-checked={showEnglish}
          className="learn-pinyin-toggle min-h-11 motion-reduce:transition-none"
          onClick={() => setShowEnglish(value => !value)}
        >
          <span className="learn-pinyin-dot" aria-hidden="true" />
          English: {showEnglish ? "On" : "Off"}
        </button>
        </div>
      </div>
      {children}
      </div>
    </PinyinProvider>
  );
}
