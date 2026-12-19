"use client";

import { type ReactNode, useState } from "react";
import { PinyinProvider } from "@/components/learn/steps/shared";

export function CoursePinyin({ children, backLink }: { children: ReactNode; backLink: ReactNode }) {
  const [showPinyin, setShowPinyin] = useState(true);

  return (
    <PinyinProvider showPinyin={showPinyin}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {backLink}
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
      </div>
      {children}
    </PinyinProvider>
  );
}
