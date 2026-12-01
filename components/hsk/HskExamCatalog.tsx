"use client";

import { useId, useRef, useState } from "react";
import type { HskExamSummary } from "./HskNovuExperience";
import { HskExamDeckCard } from "./HskExamDeckCard";

export function HskExamCatalog({ exams }: { exams: HskExamSummary[] }) {
  const [visibleCount, setVisibleCount] = useState(6);
  const gridId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const moreRef = useRef<HTMLButtonElement>(null);
  const shown = Math.min(visibleCount, exams.length);

  return (
    <>
      <div id={gridId} ref={gridRef} className="novu-exam-grid" style={{ scrollMarginTop: 96 }}>
        {exams.slice(0, shown).map(exam => <HskExamDeckCard key={exam.id} exam={exam} paper />)}
      </div>
      <div className="hsk-catalog-controls">
        <p role="status">Showing {shown} of {exams.length} exams</p>
        {shown < exams.length ? (
          <button ref={moreRef} type="button" aria-controls={gridId} onClick={() => setVisibleCount(count => count + 6)}>
            Show more exams <span aria-hidden="true">↓</span>
          </button>
        ) : null}
        {shown > 6 ? (
          <button type="button" aria-controls={gridId} aria-expanded={true} onClick={() => {
            setVisibleCount(6);
            requestAnimationFrame(() => {
              moreRef.current?.focus({ preventScroll: true });
              gridRef.current?.scrollIntoView({ block: "start", behavior: "instant" });
            });
          }}>
            Show fewer exams <span aria-hidden="true">↑</span>
          </button>
        ) : null}
      </div>
    </>
  );
}
