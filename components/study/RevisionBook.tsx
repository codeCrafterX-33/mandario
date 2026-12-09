"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { RevisionSection } from "./revision-content";
import { paginateRevisionBlocks, type RevisionPage } from "@/lib/revision-pagination";
import { BookReader } from "./StudyBook";
import { pageOffsets } from "@/lib/book-spread";
import { useBookNavigation } from "./useBookNavigation";
import { SelectField } from "@/components/ui/SelectField";

const sectionLayout = "flex min-h-0 flex-col";
const bodyLayout = "mt-4 min-h-0 pr-2";
const blockLayout = "grid content-start gap-[var(--revision-block-gap,1.25rem)]";

function RevisionHeading({ label, title }: { label: string; title: string }) {
  return <header className="shrink-0">
    <p className="text-xs font-bold uppercase tracking-widest text-emerald-900">{label}</p>
    <h2 className="mt-2 text-2xl font-bold">{title}</h2>
  </header>;
}

export function RevisionBook({ lessonSlug, title, label, sections }: { lessonSlug: string; title: string; label: string; sections: RevisionSection[] }) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<RevisionPage[]>([]);
  const offsets = useMemo(() => pageOffsets(pages.map(page => page.end - page.start)), [pages]);
  const book = useBookNavigation(offsets, `revision:${lessonSlug}`);
  useEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;
    let active = true;
    function layout() {
      if (!active || !measure || !measure.clientWidth) return;
      const bodies = Array.from(measure.querySelectorAll<HTMLElement>("[data-revision-body]"));
      if (bodies.some(body => !body.clientHeight)) return;
      const heights = bodies.map(body => Array.from(body.firstElementChild!.children, block => (block as HTMLElement).offsetHeight));
      const gap = Number.parseFloat(getComputedStyle(bodies[0]?.firstElementChild ?? measure).rowGap) || 0;
      setPages(paginateRevisionBlocks(heights, bodies.map(body => body.clientHeight), gap));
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
    return <div className={`${sectionLayout} h-[var(--revision-page-height,auto)]`}>
      <RevisionHeading label={label} title={section.title} />
      <div className={`${bodyLayout} flex-1 max-h-[var(--revision-body-limit,var(--reading-height))] overflow-x-hidden overflow-y-auto overscroll-contain [touch-action:pan-y_pinch-zoom]`} tabIndex={0} aria-label={`${section.title} reading page`}>
        <div className={blockLayout}>{section.blocks.slice(page.start, page.end).map(block => <div key={block.id}>{block.content}</div>)}</div>
      </div>
    </div>;
  }
  return <BookReader book={book} title={title} pageCount={pages.length}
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
