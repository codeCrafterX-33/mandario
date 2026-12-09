"use client";

import { useEffect, useLayoutEffect, useId, useRef, useState, type ReactNode } from "react";
import { ChevronsDown, ChevronsUp, Hand } from "lucide-react";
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
  const openingBounds = useRef<DOMRect | null>(null);
  const closingBounds = useRef<DOMRect | null>(null);
  useLayoutEffect(() => {
    const element = book.swipeSurface.current;
    const from = openingBounds.current;
    if (!opened || !element || !from) return;
    // Measure the final reading layout, then grow visually without repeatedly
    // repaginating the text at every animation frame.
    element.style.transform = "";
    const to = element.getBoundingClientRect();
    if (!to.width || !to.height) return;
    const transform = `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`;
    element.style.transformOrigin = "top left";
    if (!pageCount) {
      element.style.transform = transform;
      return;
    }
    openingBounds.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const growth = element.animate([{ transform }, { transform: "none" }], {
      duration: 1000,
      easing: "cubic-bezier(.22,.7,.25,1)",
    });
    return () => growth.cancel();
  }, [opened, pageCount, book.swipeSurface]);
  const [expanded, setExpanded] = useState(false);
  const [controlsOverride, setControlsOverride] = useState<boolean | null>(null);
  const controlsVisible = controlsOverride ?? (!expanded || book.wide);
  const controlsId = useId();
  const toolbarId = useId();
  const [toolbarVisible, setToolbarVisible] = useState(true);
  const contentsId = useId();
  const [contentsOverride, setContentsOverride] = useState<boolean | null>(null);
  const contentsVisible = contentsOverride ?? (!expanded || book.wide);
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
  }, [expanded, opened, controlsVisible, contentsVisible, toolbarVisible]);

  useLayoutEffect(() => {
    const element = book.swipeSurface.current;
    if (!element) return;
    if (closing) {
      closingBounds.current = element.getBoundingClientRect();
      return;
    }
    if (opened || expanded || !closingBounds.current) return;
    const from = closingBounds.current;
    closingBounds.current = null;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const to = element.getBoundingClientRect();
    if (!to.width || !to.height) return;
    element.style.transformOrigin = "top left";
    // Once the cover folds shut, ease the full-size book back into its
    // compact layout, including the space released by the reading controls.
    const shrink = element.animate([
      { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})` },
      { transform: "none" },
    ], { duration: 1000, easing: "cubic-bezier(.22,.7,.25,1)" });
    return () => shrink.cancel();
  }, [opened, closing, expanded, book.swipeSurface]);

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
  const page = (index: number | null, ruler?: ReactNode) => index === null && !ruler ? null : (
    <div className="flex h-full min-h-0 flex-col">
      <div className="relative min-h-0 flex-1">
        {ruler}
        {index === null ? <p>Preparing your book…</p> : renderPage(index)}
      </div>
      <p className={animation.pageNumber} aria-hidden={index === null}>
        <span className="sr-only">Page </span>{(index ?? 0) + 1}
      </p>
    </div>
  );
  const turned = spread.left === null ? spread.first : (spread.first + 1) / 2;
  const leftCount = Math.min(8, turned);
  const remaining = Math.max(0, pageCount - spread.last - 1);
  const rightCount = Math.min(8, book.wide ? Math.ceil(remaining / 2) : remaining);
  return <div ref={readerRef} className={`relative ${expanded ? animation.expandedReader : "[--reading-height:min(55svh,28rem)]"}`}>
    {opened && <div className={toolbarVisible ? "mt-3 flex flex-wrap items-end justify-end gap-2" : animation.toolbarCollapsed}>
      {toolbar && <button
        type="button"
        aria-label={toolbarVisible ? "Hide book toolbar" : "Show book toolbar"}
        aria-expanded={toolbarVisible}
        aria-controls={toolbarId}
        title={toolbarVisible ? "Hide book toolbar" : "Show book toolbar"}
        onClick={() => setToolbarVisible(visible => !visible)}
        className={animation.toolbarToggle}
      >
        <span>{toolbarVisible ? <ChevronsUp size={16} aria-hidden="true" /> : <ChevronsDown size={16} aria-hidden="true" />}</span>
      </button>}
      <div id={toolbarId} className={toolbarVisible ? "contents" : undefined} hidden={!toolbarVisible}>
      {toolbar && <>
        <div id={contentsId} hidden={!contentsVisible} className="order-last w-full sm:order-first sm:mr-auto sm:w-auto">
          {toolbar}
        </div>
        <button type="button" aria-expanded={contentsVisible} aria-controls={contentsId} onClick={() => setContentsOverride(!contentsVisible)} className="mr-auto min-h-11 rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-2 text-xs font-semibold text-emerald-950 sm:mr-0">
          Contents
        </button>
      </>}
      <button type="button" aria-expanded={controlsVisible} aria-controls={controlsId} onClick={() => setControlsOverride(!controlsVisible)} className="min-h-11 rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-2 text-xs font-semibold text-emerald-950 sm:px-3">
        {controlsVisible ? "Hide" : "Show"} controls
      </button>
      <button type="button" aria-pressed={expanded} onClick={() => setExpanded(value => !value)} className="min-h-11 rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-2 text-xs font-bold text-emerald-950 sm:px-3 sm:text-sm">
        {expanded ? "Exit full height" : "Full height"}
      </button>
      </div>
    </div>}
    <div ref={book.swipeSurface} {...book.swipeHandlers} className={`${styles.book} ${animation.readerBook} ${closed ? animation.closed : `${animation.opening} ${animation.spread} ${closing ? animation.closing : ""}`}`}>
      {opened && pageCount > 0 && <button type="button" aria-label="Bookmark this page" aria-pressed={book.bookmarked} title={book.bookmarked ? "Remove bookmark" : "Bookmark this page"} disabled={book.busy} onClick={book.toggleBookmark} className={animation.bookmark} />}
      {opened && <>
        <div aria-hidden="true" className={animation.leftStack} data-turned-pages={turned}>{Array.from({ length: leftCount }, (_, index) => <span key={index} style={{ transform: `translate(${-2 * (index + 1)}px, ${index + 1}px)` }} />)}</div>
        <div aria-hidden="true" className={animation.rightStack}>{Array.from({ length: rightCount }, (_, index) => <span key={index} style={{ transform: `translate(${2 * (index + 1)}px, ${index + 1}px)` }} />)}</div>
        <div className={`${styles.page} ${animation.previousPage}`}>
          {page(left) ?? <div className={animation.insideCover}><span className={animation.label}>Mandario · {coverLabel}</span><p className={animation.title}>{title}</p><span className={animation.rule} /><p className="text-sm text-zinc-500">A little practice, a little progress.</p></div>}
        </div>
      </>}
      <button ref={coverRef} type="button" aria-label={`Open book: ${title}`} aria-expanded={opened} disabled={opened} tabIndex={opened ? -1 : 0} onClick={() => {
        openingBounds.current = book.swipeSurface.current?.getBoundingClientRect() ?? null;
        book.open();
      }} className={animation.cover}>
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
      <article className="h-full">{page(right, measure)}</article>
      {showSwipeHint && <span aria-hidden="true" className={animation.swipeHint}>
        <Hand size={22} strokeWidth={1.8} />
        Swipe left
      </span>}
    </div>
    </div>
    {opened && <BookPager id={controlsId} visible={controlsVisible} spread={spread} count={pageCount} busy={book.busy} onNavigate={book.navigate} label={pagerLabel} />}
  </div>;
}
