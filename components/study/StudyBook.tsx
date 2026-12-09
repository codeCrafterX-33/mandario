"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Hand } from "lucide-react";
import styles from "@/components/learn/word-bank.module.css";
import animation from "./study-book.module.css";

import type { useBookNavigation } from "./useBookNavigation";
import { BookPager } from "./BookPager";

type ReaderProps = {
  book: ReturnType<typeof useBookNavigation>;
  title: string;
  coverLabel?: string;
  pagerLabel: string;
  toolbar?: ReactNode;
  pageCount: number;
  measure: ReactNode;
  renderPage: (index: number) => ReactNode;
};

export function StudyBook({ children }: { children: ReactNode }) {
  return <div className={styles.book}><div className={styles.page}>{children}</div></div>;
}

export function BookReader({ book, title, coverLabel = "Study notebook", pagerLabel, pageCount, measure, renderPage, toolbar }: ReaderProps) {
  const { opened, closing, turn, spread } = book;
  const closed = !opened;
  const readerRef = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  useLayoutEffect(() => {
    if (!expanded) return;
    if (!opened) { setExpanded(false); return; }
    const reader = readerRef.current;
    const header = document.getElementById("main-header");
    if (!reader) return;
    const align = () => reader.style.setProperty("--nav-height", `${header?.getBoundingClientRect().height ?? 0}px`);
    align();
    reader.scrollIntoView({ block: "start", behavior: "instant" });
    const observer = new ResizeObserver(align);
    if (header) observer.observe(header);
    return () => observer.disconnect();
  }, [expanded, opened]);

  const pageRef = useRef<HTMLDivElement>(null);
  const coverRef = useRef<HTMLButtonElement>(null);
  const wasOpened = useRef(false);
  useEffect(() => {
    if (opened) pageRef.current?.focus({ preventScroll: true });
    else if (wasOpened.current) coverRef.current?.focus({ preventScroll: true });
    wasOpened.current = opened;
  }, [opened]);
  const [swipeHintSeen, setSwipeHintSeen] = useState(false);
  const showSwipeHint = opened && !book.busy && !swipeHintSeen && pageCount > 1 && spread.first === 0;
  useEffect(() => {
    if (spread.first > 0) setSwipeHintSeen(true);
    if (!showSwipeHint) return;
    const timer = window.setTimeout(() => setSwipeHintSeen(true), 3800);
    return () => window.clearTimeout(timer);
  }, [showSwipeHint, spread.first]);
  const forward = turn?.direction === "next";
  // Only the turning leaf moves. Keep the old page under its landing face.
  const left = turn && forward ? turn.from.left : spread.left;
  const right = turn && !forward ? turn.from.right : spread.right;
  const front = turn && (forward ? turn.from.right : turn.to.right);
  const landing = turn && (forward ? turn.to : turn.from);
  const back = landing && (book.wide ? landing.left : landing.right);
  const page = (index: number | null) => index === null ? null : (
    <div className="flex h-full flex-col">
      <div className="flex-1">{renderPage(index)}</div>
      <p className="mt-5 border-t border-[#d9ccb5] pt-4 text-center text-sm tabular-nums text-zinc-500">
        <span className="sr-only">Page </span>{index + 1}
      </p>
    </div>
  );
  const turned = spread.left === null ? spread.first : (spread.first + 1) / 2;
  const leftCount = Math.min(8, turned);
  const remaining = Math.max(0, pageCount - spread.last - 1);
  const rightCount = Math.min(8, book.wide ? Math.ceil(remaining / 2) : remaining);
  return <div ref={readerRef} className={expanded ? animation.expandedReader : "[--reading-height:min(55svh,28rem)]"}>
    {opened && <div className="mt-5 flex flex-wrap items-center gap-3">
      {toolbar}
      <button type="button" aria-pressed={expanded} onClick={() => setExpanded(value => !value)} className="ml-auto min-h-11 rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-3 text-sm font-bold text-emerald-950">
        {expanded ? "Exit full height" : "Full height"}
      </button>
    </div>}
    <div {...book.swipeHandlers} className={`${styles.book} ${closed ? animation.closed : `${animation.opening} ${animation.spread} ${closing ? animation.closing : ""}`}`}>
      {opened && <>
        <div aria-hidden="true" className={animation.leftStack} data-turned-pages={turned}>{Array.from({ length: leftCount }, (_, index) => <span key={index} style={{ transform: `translate(${-2 * (index + 1)}px, ${index + 1}px)` }} />)}</div>
        <div aria-hidden="true" className={animation.rightStack}>{Array.from({ length: rightCount }, (_, index) => <span key={index} style={{ transform: `translate(${2 * (index + 1)}px, ${index + 1}px)` }} />)}</div>
        <div className={`${styles.page} ${animation.previousPage}`}>
          {page(left) ?? <div className={animation.insideCover}><span className={animation.label}>Mandario · {coverLabel}</span><p className={animation.title}>{title}</p><span className={animation.rule} /><p className="text-sm text-zinc-500">A little practice, a little progress.</p></div>}
        </div>
      </>}
      <button ref={coverRef} type="button" aria-label={`Open book: ${title}`} aria-expanded={opened} disabled={opened} tabIndex={opened ? -1 : 0} onClick={book.open} className={animation.cover}>
        <span className={animation.label}>Mandario · {coverLabel}</span>
        <span className={animation.rule} />
        <span className={animation.title}>{title}</span>
        <span className={animation.label}>Open book →</span>
      </button>
    {opened && turn && <div key={turn.to.first} aria-hidden="true" inert className={`${animation.turnSheet} ${turn.direction === "next" ? animation.turnNext : animation.turnPrevious}`}>
      <div className={`${styles.page} ${animation.sheetFront}`}>{page(front)}</div>
      <div className={`${styles.page} ${animation.sheetBack}`}>{page(back)}</div>
    </div>}
    <div ref={pageRef} tabIndex={-1} hidden={closed} className={`${styles.page} ${animation.activePage}`}>
      <article className="relative h-full">{measure}{page(right)}</article>
      {showSwipeHint && <span aria-hidden="true" className={animation.swipeHint}>
        <Hand size={22} strokeWidth={1.8} />
        Swipe left
      </span>}
    </div>
    </div>
    {opened && <BookPager spread={spread} count={pageCount} busy={book.busy} onNavigate={book.navigate} label={pagerLabel} />}
  </div>;
}
