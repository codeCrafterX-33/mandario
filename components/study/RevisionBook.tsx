"use client";

import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import type { RevisionSection } from "./revision-sections";
import { paginateRevisionBlocks, type RevisionPage } from "@/lib/revision-pagination";
import { BookReader } from "./StudyBook";
import { pageOffsets } from "@/lib/book-spread";
import { useBookNavigation } from "./useBookNavigation";
import { SelectField } from "@/components/ui/SelectField";

const sectionLayout = "flex min-h-0 flex-col";
const bodyLayout = "mt-4 min-h-0 pr-2";
const blockLayout = "grid content-start gap-[var(--revision-block-gap,1.25rem)]";

function pageColumns(height: number): CSSProperties {
  return { height: `${height}px`, columnCount: 1, columnFill: "auto", columnGap: "0px" };
}

function RevisionHeading({ label, title }: { label: string; title: string }) {
  return <header className="shrink-0">
    <p className="text-xs font-bold uppercase tracking-widest text-emerald-900">{label}</p>
    <h2 className="mt-2 text-2xl font-bold">{title}</h2>
  </header>;
}

export function RevisionBook({ lessonSlug, title, label, sections, bookmarkStore, onReadingChange, keepBookmarkInReadingMode }: {
  lessonSlug: string; title: string; label: string; sections: RevisionSection[];
  onReadingChange?: (active: boolean) => void;
  keepBookmarkInReadingMode?: boolean;
  bookmarkStore?: Parameters<typeof useBookNavigation>[2];
}) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [{ pages, capacities }, setLayout] = useState<{ pages: RevisionPage[]; capacities: number[] }>({ pages: [], capacities: [] });
  const offsets = useMemo(() => {
    const starts = pageOffsets(sections.map(section => section.blocks.length));
    return pages.map(({ section, start, continuation }) =>
      starts[section] + start + (continuation ? continuation.column / continuation.count : 0));
  }, [pages, sections]);
  const book = useBookNavigation(offsets, `revision:${lessonSlug}`, bookmarkStore);
  useEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;
    let active = true;
    function layout() {
      if (!active || !measure || !measure.clientWidth) return;
      const bodies = Array.from(measure.querySelectorAll<HTMLElement>("[data-revision-body]"));
      if (bodies.some(body => !body.clientHeight)) return;
      const blocks = bodies.map(body => Array.from(body.firstElementChild!.children) as HTMLElement[]);
      const heights = blocks.map(section => section.map(block => block.offsetHeight));
      const capacities = bodies.map(body => body.clientHeight);
      const gap = Number.parseFloat(getComputedStyle(bodies[0]?.firstElementChild ?? measure).rowGap) || 0;
      const columns = measure.closest("dialog:modal") ? blocks.map((section, index) => {
        const capacity = capacities[index];
        return section.map((block, blockIndex) => {
          if (heights[index][blockIndex] <= capacity || !block.clientWidth) return 1;
          // Measure the same browser line breaks that the printed page will use.
          Object.assign(block.style, pageColumns(capacity));
          const count = Math.ceil((block.scrollWidth - 1) / block.getBoundingClientRect().width);
          block.removeAttribute("style");
          return count;
        });
      }) : undefined;
      setLayout({ pages: paginateRevisionBlocks(heights, capacities, gap, columns), capacities });
    }
    const observer = new ResizeObserver(layout);
    observer.observe(measure);
    measure.querySelectorAll("[data-revision-body]").forEach(body => observer.observe(body));
    layout();
    void document.fonts.ready.then(layout);
    return () => { active = false; observer.disconnect(); };
  }, [sections]);

  function renderPage(index: number) {
    const page = pages[index];
    if (!page) return <p>Preparing your revision book…</p>;
    const section = sections[page.section];
    const continuation = page.continuation;
    const blocks = section.blocks.slice(page.start, page.end);
    return <div className={`${sectionLayout} h-[var(--revision-page-height,auto)]`}>
      <RevisionHeading label={label} title={section.title} />
      <div className={`${bodyLayout} flex-1 max-h-[var(--revision-body-limit,var(--reading-height))] [overflow:var(--revision-body-overflow,hidden_auto)] overscroll-contain [touch-action:pan-y_pinch-zoom]`} tabIndex={0} aria-label={`${section.title} reading page`}>
        {continuation ? <div className="overflow-clip">
          {continuation.column === 0 && <div className="sr-only">{blocks[0].content}</div>}
          <div aria-hidden="true" style={{ ...pageColumns(capacities[page.section]), transform: `translateX(-${continuation.column * 100}%)` }}>
            {blocks[0].content}
          </div>
        </div> : <div className={blockLayout}>{blocks.map(block => <div key={block.id}>{block.content}</div>)}</div>}
      </div>
    </div>;
  }
  return <BookReader keepBookmarkInReadingMode={keepBookmarkInReadingMode} onReadingChange={onReadingChange} book={book} title={title} pageCount={pages.length}
      toolbar={<fieldset disabled={book.busy || !pages.length} className="relative z-20 min-w-0 w-full sm:w-72 disabled:opacity-50 [--select-accent:#175a67] [--select-active-bg:#e3efeb]">
        <SelectField
          label="Contents"
          name="revision-contents"
          value={String(pages[book.current]?.section ?? 0)}
          options={sections.map((section, index) => ({ value: String(index), label: section.title }))}
          onValueChange={value => book.navigate(pages.findIndex(page => page.section === Number(value)))}
        />
      </fieldset>}
      coverLabel={label} pagerLabel="Revision book pages" renderPage={renderPage}
      measure={<div ref={measureRef} aria-hidden="true" inert className="invisible pointer-events-none absolute inset-0 h-[var(--revision-page-height,0px)] overflow-hidden">
        {sections.map(section => <div key={section.id} className={`${sectionLayout} h-[var(--revision-page-height,auto)]`}>
          <RevisionHeading label={label} title={section.title} />
          <div data-revision-body className={`${bodyLayout} flex-[var(--revision-ruler-flex,none)] h-[var(--revision-body-limit,var(--reading-height))] overflow-hidden`}>
            <div className={blockLayout}>{section.blocks.map(block => <div key={block.id}>{block.content}</div>)}</div>
          </div>
        </div>)}
      </div>} />;
}
