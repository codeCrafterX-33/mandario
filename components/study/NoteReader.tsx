"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { BookReader } from "./StudyBook";
import { pageOffsets } from "@/lib/book-spread";
import { useBookNavigation } from "./useBookNavigation";
import { paginateNote } from "@/lib/note-pagination";

export function NoteReader({ noteId, content, title }: { noteId: string; content: string; title: string }) {
  const measureRef = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<string[]>([]);
  const offsets = useMemo(() => pageOffsets(pages.map(page => page.length)), [pages]);
  const book = useBookNavigation(offsets, `note:${noteId}`);
  useEffect(() => {
    const measure = measureRef.current;
    if (!measure) return;
    let active = true;
    function layout() {
      if (!active || !measure || !measure.clientWidth) return;
      setPages(paginateNote(content, text => {
        measure.textContent = text;
        return measure.scrollHeight <= measure.clientHeight;
      }));
    }
    const observer = new ResizeObserver(layout);
    observer.observe(measure);
    layout();
    void document.fonts.ready.then(layout);
    return () => { active = false; observer.disconnect(); };
  }, [content]);
  const textStyle = "h-[var(--note-height,var(--reading-height))] whitespace-pre-wrap break-words leading-8 [overflow-wrap:anywhere]";
  return <BookReader book={book} title={title} pageCount={pages.length}
      pagerLabel="Note content pages" renderPage={index => <div className={textStyle}>{pages[index]}</div>}
      measure={<div ref={measureRef} aria-hidden="true" className={`invisible pointer-events-none absolute inset-x-0 top-0 overflow-hidden ${textStyle}`} />} />;
}
