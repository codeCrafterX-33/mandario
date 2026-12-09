"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RevisionSection } from "./revision-content";
import { paginateRevisionBlocks, type RevisionPage } from "@/lib/revision-pagination";
import { BookReader } from "./StudyBook";
import { pageOffsets } from "@/lib/book-spread";
import { useBookNavigation } from "./useBookNavigation";

export function RevisionBook({ title, label, sections }: { title: string; label: string; sections: RevisionSection[] }) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<RevisionPage[]>([]);
  const offsets = useMemo(() => pageOffsets(pages.map(page => page.end - page.start)), [pages]);
  const book = useBookNavigation(offsets);
  useEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;
    let active = true;
    function layout() {
      if (!active || !measure || !measure.clientWidth) return;
      const heights = sections.map((_, section) => Array.from(measure.querySelectorAll<HTMLElement>(`[data-section="${section}"] > div`), block => block.getBoundingClientRect().height));
      setPages(paginateRevisionBlocks(heights, measure.clientHeight));
    }
    const observer = new ResizeObserver(layout);
    observer.observe(measure);
    layout();
    void document.fonts.ready.then(layout);
    return () => { active = false; observer.disconnect(); };
  }, [sections]);

  function renderPage(index: number) {
    const page = pages[index];
    if (!page) return <p>Preparing your revision book…</p>;
    const section = sections[page.section];
    return <>
      <p className="text-xs font-bold uppercase tracking-widest text-emerald-900">{label}</p>
      <h2 className="mt-2 text-2xl font-bold">{section.title}</h2>
      <div className={`mt-5 max-h-[var(--reading-height)] overflow-x-hidden overflow-y-auto overscroll-contain [touch-action:pan-y_pinch-zoom] pr-2`} tabIndex={0} aria-label={`${section.title} reading page`}>
        {section.blocks.slice(page.start, page.end).map(block => <div key={block.id} className="pb-5 last:pb-0">{block.content}</div>)}
      </div>
    </>;
  }
  return <BookReader book={book} title={title} pageCount={pages.length}
      toolbar={<>
      <label htmlFor="revision-contents" className="text-sm font-bold text-emerald-950">Contents</label>
      <select id="revision-contents" disabled={book.busy || !pages.length} value={pages[book.current]?.section ?? 0} onChange={event => book.navigate(pages.findIndex(page => page.section === Number(event.target.value)))} className="min-h-11 max-w-full rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-3 text-emerald-950 disabled:opacity-50">
        {sections.map((section, index) => <option key={section.id} value={index}>{section.title}</option>)}
      </select>
      </>}
      coverLabel={label} pagerLabel="Revision book pages" renderPage={renderPage}
      measure={<div ref={measureRef} aria-hidden="true" inert className={`invisible pointer-events-none absolute inset-x-0 top-0 h-[var(--reading-height)] overflow-hidden pr-2`}>
            {sections.map((section, index) => <div key={section.id} data-section={index}>{section.blocks.map(block => <div key={block.id} className="pb-5">{block.content}</div>)}</div>)}
          </div>} />;
}
