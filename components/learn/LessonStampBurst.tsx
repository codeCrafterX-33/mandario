"use client";

import type { CSSProperties } from "react";
import { createPortal } from "react-dom";

const petals = Array.from({ length: 36 }, (_, index) => {
  const angle = index * 2.399963;
  const distance = 0.55 + ((index * 7) % 13) / 26;
  return {
    "--burst-x": Math.cos(angle) * distance,
    "--burst-y": Math.sin(angle) * distance,
    "--burst-spin": `${(index % 2 ? 1 : -1) * (180 + index * 23)}deg`,
    "--burst-delay": `${(index % 7) * 13}ms`,
  } as CSSProperties;
});

export function LessonStampBurst({ onFinish }: { onFinish: () => void }) {
  return createPortal(
    <div className="lesson-stamp-burst" aria-hidden="true"
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) onFinish();
      }}>
      {petals.map((style, index) => <span key={index} style={style} />)}
    </div>,
    document.body,
  );
}
