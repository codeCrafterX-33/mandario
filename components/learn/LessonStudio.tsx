"use client";

import Link from "next/link";
import { useCourseSave } from "./useCourseSave";
import { useEffect, useRef, useState } from "react";

import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { ChineseLesson } from "@/lib/chinese-course";
import {
  courseProgressStorageKey,
  CourseProgress,
  completeLessonStep,
  completedLessonSteps,
  mergeCourseProgress,
  readCourseProgress,
} from "@/lib/chinese-course-progress";
import { PINYIN_PREF_KEY, readSavedWords, savedWordsStorageKey, type SavedWordEntry, toggleSavedWord } from "@/lib/chinese-tones";
import { applyCourseWordWrites, type CourseWordWrite } from "@/lib/course-word-outbox";
import { revisionBookHref } from "@/lib/revision-navigation";

import { PinyinProvider, RubyText } from "./steps/shared";
import { PhoneticsLab } from "./steps/PhoneticsLab";
import { WordPocket } from "./steps/WordPocket";
import { CharacterDrillLink } from "./CharacterDrillLink";
import type { LessonCharacterDrills } from "@/lib/character-drill";
import { GrammarNotes } from "./steps/GrammarNotes";
import { PatternPlayground } from "./steps/PatternPlayground";
import { Conversation } from "./steps/Conversation";
import { CharacterLab } from "./steps/CharacterLab";
import { SentenceBuilder } from "./steps/SentenceBuilder";
import { ExerciseWorkbook } from "./steps/ExerciseWorkbook";
import { DailyPhrases } from "./steps/DailyPhrases";
import { Challenge, type NextLesson } from "./steps/Challenge";
import { LessonWritingActivity } from "./steps/LessonWritingActivity";
import { activeWritingKey, writingDraftKey } from "@/lib/lesson-writing-draft";

const PINYIN_NUDGE_DISMISSED_KEY = "mandario:pinyin-nudge-dismissed:v1";
const TEXT_SIZE_PREF_KEY = "mandario:learn-text-size:v1";

type LearnTextSize = "md" | "lg" | "xl";

const TEXT_SIZE_OPTIONS: { id: LearnTextSize; label: string; title: string }[] = [
  { id: "md", label: "A", title: "Standard text size" },
  { id: "lg", label: "A+", title: "Large text size" },
  { id: "xl", label: "A++", title: "Extra large text size" },
];

export function LessonStudio({
  lesson,
  nextLesson = null,
  unitCheckpoint,
  initialActivity,
  vocabularyDeckReady = true,
  hasCharacterLabSet = false,
  characterDrills,
  initialWord,
  userId,
}: {
  lesson: ChineseLesson;
  nextLesson?: NextLesson | null;
  unitCheckpoint?: { slug: string; unitNumber: number } | null;
  initialActivity?: string;
  vocabularyDeckReady?: boolean;
  hasCharacterLabSet?: boolean;
  characterDrills?: LessonCharacterDrills;
  initialWord?: string;
  userId: string | null;
}) {
  const { save, saveState, retrySave, pendingWords: queuedWords, wordStorageError, wordSaveError } = useCourseSave(userId);
  const [savedWords, setSavedWords] = useState<SavedWordEntry[]>([]);
  const savedWordsRef = useRef<SavedWordEntry[]>([]);
  const pendingWords = useRef(new Map<string, CourseWordWrite>());
  const [progress, setProgress] = useState<CourseProgress>({});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const activityTrailRef = useRef<HTMLElement>(null);
  const previousIndex = useRef(0);
  const [index, updateIndex] = useState(() => Math.max(0, lesson.steps.findIndex(step => step.id === initialActivity)));
  const interacted = useRef(false);
  const writingPlace = activeWritingKey(userId, lesson.slug);
  const setIndex: typeof updateIndex = (value) => {
    interacted.current = true;
    const next = typeof value === 'function' ? value(index) : value;
    const target = lesson.steps[next];
    try {
      if (target?.kind === 'writing') sessionStorage.setItem(writingPlace, target.id);
      else sessionStorage.removeItem(writingPlace);
    } catch { /* Draft availability is handled by the writing activity. */ }
    updateIndex(next);
  };
  const retryLoad = useRef<() => void>(() => {});
  const [loadError, setLoadError] = useState(false);
  const [practiceRound, setPracticeRound] = useState(0);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState(false);
  const [accountSynced, setAccountSynced] = useState(false);
  const pendingProgress = useRef<CourseProgress>({});
  const [showPinyin, setShowPinyin] = useState<boolean>(lesson.defaultPinyin ?? true);
  const [textSize, setTextSize] = useState<LearnTextSize>("md");
  const [nudgeDismissed, setNudgeDismissed] = useState(false);
  const [hardModeToast, setHardModeToast] = useState(false);
  const [sizeToast, setSizeToast] = useState<string | null>(null);
  const storageUserId = userId;

  useEffect(() => {
    let cancelled = false;
    pendingProgress.current = {};
    pendingWords.current.clear();
    savedWordsRef.current = [];
    setSavedWords([]);
    setAccountSynced(false);
    interacted.current = false;
    let saved: CourseProgress = {};
    try {
      saved = readCourseProgress(localStorage.getItem(courseProgressStorageKey(userId)));
      savedWordsRef.current = applyCourseWordWrites(readSavedWords(localStorage.getItem(savedWordsStorageKey(userId))), queuedWords());
      setSavedWords(savedWordsRef.current);
      const savedPinyin = localStorage.getItem(PINYIN_PREF_KEY);
      if (savedPinyin === "0") setShowPinyin(false);
      else if (savedPinyin === "1") setShowPinyin(true);
      else setShowPinyin(lesson.defaultPinyin ?? true);
      const savedSize = localStorage.getItem(TEXT_SIZE_PREF_KEY);
      if (savedSize === "md" || savedSize === "lg" || savedSize === "xl") {
        setTextSize(savedSize);
      }
      if (sessionStorage.getItem(PINYIN_NUDGE_DISMISSED_KEY) === "1") {
        setNudgeDismissed(true);
      }
    } catch {
      setStorageError(true);
    }
    setProgress(saved);
    const done = completedLessonSteps(lesson, saved);
    const next = lesson.steps.findIndex((s) => !done.includes(s.id));
    let resumeWriting: string | null = null;
    try { resumeWriting = sessionStorage.getItem(writingPlace); } catch { /* Optional recovery. */ }
    const explicitIndex = lesson.steps.findIndex(s => s.id === initialActivity);
    const requestedIndex = explicitIndex >= 0 ? explicitIndex : lesson.steps.findIndex(s => s.kind === "writing" && s.id === resumeWriting);
    updateIndex(requestedIndex >= 0 ? requestedIndex : next < 0 ? 0 : next);
    setReady(true);

    let loading = false;
    let synced = false;
    const load = () => {
      if (loading || synced || cancelled || !userId) return;
      loading = true;
      setLoadError(false);
      const wordsBeforeLoad = queuedWords();
      void fetch("/api/learn/progress")
        .then((res) => (res.ok ? res.json() : null))
        .then((data: { authenticated?: boolean; userId?: string; progress?: CourseProgress; savedWords?: SavedWordEntry[] } | null) => {
          if (cancelled) return;
          if (!data?.authenticated || data.userId !== userId) throw new Error("Account progress unavailable");
          void fetch("/api/learn/progress", {
            method: "POST", headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ type: "visit", lessonSlug: lesson.slug, expectedUserId: userId }), keepalive: true,
          }).catch(() => {});
          savedWordsRef.current = applyCourseWordWrites(data.savedWords ?? [], [
            ...wordsBeforeLoad, ...queuedWords(), ...pendingWords.current.values(),
          ]);
          pendingWords.current.clear();
          setSavedWords(savedWordsRef.current);
          synced = true;
          setAccountSynced(true);
          const accountKey = courseProgressStorageKey(data.userId);
          let accountSaved: CourseProgress = {};
          try { accountSaved = readCourseProgress(localStorage.getItem(accountKey)); } catch { setStorageError(true); }
          accountSaved = mergeCourseProgress(accountSaved, pendingProgress.current);
          pendingProgress.current = {};
          const serverProgress = data.progress ?? {};
          const merged = mergeCourseProgress(serverProgress, accountSaved);
          setProgress(merged);
          if (!interacted.current) {
            const next = lesson.steps.findIndex(step => !completedLessonSteps(lesson, merged).includes(step.id));
            updateIndex(requestedIndex >= 0 ? requestedIndex : Math.max(0, next));
          }
          try {
            localStorage.setItem(accountKey, JSON.stringify(merged));
            localStorage.setItem(savedWordsStorageKey(data.userId), JSON.stringify(savedWordsRef.current));
          } catch {
            // Ignore storage error
          }
          // Push this account’s saved stamps and steps completed during initial loading.
          const hasLocalExtras = Object.entries(accountSaved).some(([slug, steps]) => {
            const remote = new Set(serverProgress[slug] ?? []);
            return steps.some((id) => !remote.has(id));
          });
          if (hasLocalExtras) {
            save({ type: "merge", progress: accountSaved });
          }
        })
        .catch(() => { if (!cancelled) setLoadError(true); })
        .finally(() => { loading = false; });
    };
    retryLoad.current = load;
    load();
    window.addEventListener("online", load);
    return () => {
      cancelled = true;
      window.removeEventListener("online", load);
    };
  }, [lesson, initialActivity, userId, save, queuedWords, writingPlace]);

  function handleTogglePinyin() {
    setShowPinyin((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(PINYIN_PREF_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage errors
      }
      if (!next) {
        setHardModeToast(true);
      } else {
        setHardModeToast(false);
      }
      return next;
    });
  }

  function handleTextSizeChange(next: LearnTextSize) {
    setTextSize(next);
    const labelMap: Record<LearnTextSize, string> = {
      md: "Standard (A)",
      lg: "Large (A+)",
      xl: "Extra Large (A++)",
    };
    setSizeToast(`Text size: ${labelMap[next]}.`);
    try {
      localStorage.setItem(TEXT_SIZE_PREF_KEY, next);
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    if (!sizeToast) return;
    const timer = window.setTimeout(() => setSizeToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [sizeToast]);

  function dismissPinyinNudge() {
    setNudgeDismissed(true);
    try {
      sessionStorage.setItem(PINYIN_NUDGE_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage errors
    }
  }

  useEffect(() => {
    if (!hardModeToast) return;
    const timer = window.setTimeout(() => setHardModeToast(false), 4000);
    return () => window.clearTimeout(timer);
  }, [hardModeToast]);

  useEffect(() => {
    if (previousIndex.current !== index) {
      // A shared word drill returns to the matching card, not the start of
      // the word collection. Normal activity switches keep the heading focus.
      const word = initialWord && !interacted.current ? document.getElementById("word-" + initialWord) : null;
      const target = word?.querySelector<HTMLButtonElement>(".learn-word-card") ?? headingRef.current;
      target?.focus({ preventScroll: true });
      (word || target)?.scrollIntoView({ block: "start" });
      previousIndex.current = index;
    }
  }, [index, initialWord]);

  useEffect(() => {
    const trail = activityTrailRef.current;
    if (!trail) return;
    const items = Array.from(trail.querySelectorAll<HTMLElement>('button, a'));
    const centerCurrent = (smooth = false) => {
      // Desktop activities wrap into rows; only scroll the horizontal strip.
      if (getComputedStyle(trail).flexWrap !== 'nowrap') return;
      const first = items[0], last = items.at(-1);
      const active = trail.querySelector<HTMLElement>('[aria-current="step"]');
      if (!first || !last || !active) return;
      // End spacing lets even the first and last activities reach the center.
      trail.style.setProperty('--trail-start', `${Math.max(0, (trail.clientWidth - first.offsetWidth) / 2)}px`);
      trail.style.setProperty('--trail-end', `${Math.max(0, (trail.clientWidth - last.offsetWidth) / 2)}px`);
      const viewport = trail.getBoundingClientRect();
      const current = active.getBoundingClientRect();
      trail.scrollTo({
        left: trail.scrollLeft + current.left + current.width / 2 - viewport.left - trail.clientWidth / 2,
        behavior: smooth && !window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'instant',
      });
    };
    centerCurrent(true);
    const observer = new ResizeObserver(() => centerCurrent());
    observer.observe(trail, { box: 'border-box' });
    items.forEach(item => observer.observe(item));
    return () => observer.disconnect();
  }, [index, lesson.steps, showPinyin, textSize, progress]);

  const progressNotice = saveState === "error" ? (wordSaveError || "Your changes couldn’t be saved.")
    : !accountSynced && storageError ? "Your progress may be lost when you leave this page."
    : ready && !userId ? "Progress stays on this device."
    : null;
  const done = completedLessonSteps(lesson, progress);
  const step = lesson.steps[index];
  const lessonCompleted = ready && lesson.steps.length > 0 && done.length === lesson.steps.length;
  // The lesson is ready on the server. Only the stamp count depends on the
  // browser/account read, and any stamps already on this device are usable.
  const progressPending = !ready || Boolean(userId && !accountSynced && !loadError && !done.length);

  function handleToggleSavedWord(word: SavedWordEntry) {
    const entry = { hanzi: word.hanzi, pinyin: word.pinyin, meaning: word.meaning };
    const alreadySaved = savedWordsRef.current.some(item => item.hanzi === word.hanzi);
    const next = toggleSavedWord(savedWordsRef.current, entry);
    savedWordsRef.current = next;
    setSavedWords(next);
    const write: CourseWordWrite = { type: "word", action: alreadySaved ? "remove" : "save", word: entry };
    if (!accountSynced) pendingWords.current.set(word.hanzi, write);
    if (userId) save(write);
    try { localStorage.setItem(savedWordsStorageKey(storageUserId), JSON.stringify(next)); }
    catch { setStorageError(true); }
  }

  function markComplete() {
    interacted.current = true;
    if (!accountSynced) {
      pendingProgress.current = completeLessonStep(lesson, pendingProgress.current, step.id);
    }
    const next = completeLessonStep(lesson, progress, step.id);
    setProgress(next);
    try {
      localStorage.setItem(courseProgressStorageKey(storageUserId), JSON.stringify(next));
    } catch {
      setStorageError(true);
    }
    if (userId) {
      save({ type: "step", lessonSlug: lesson.slug, stepId: step.id });
    }
  }

  const wordStepIndex = lesson.steps.findIndex(s => s.kind === "words");
  function openWordPocket() {
    if (wordStepIndex < 0) return;
    setIndex(wordStepIndex);
    requestAnimationFrame(() => headingRef.current?.focus());
  }

  const isHsk = lesson.trackId?.startsWith("hsk-");
  const trackLabel = isHsk ? `Mandario HSK ${lesson.trackId!.slice(4)}` : "Elementary Comprehensive I";
  const trackHref = isHsk ? `/learn?track=${lesson.trackId}` : "/learn";
  const practiceHref = `/learn/${lesson.slug}?${new URLSearchParams({ activity: step.id })}`;
  const revisionHref = revisionBookHref(lesson.slug, practiceHref);

  return (
    <PinyinProvider showPinyin={showPinyin} trackId={lesson.trackId ?? "elementary-1"}>
      <main
        className={`learn-shell learn-${lesson.color} learn-size-${textSize}`}
        data-text-size={textSize}
      >
        <div className="learn-wrap">
          <nav aria-label="Lesson notebook" className="mb-6 flex flex-wrap gap-3 text-sm font-bold">
            <Link href={revisionHref} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#175a67] bg-[#175a67] px-5 py-3 !text-white shadow-sm transition hover:bg-[#104653] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#175a67]">Lesson revision <span aria-hidden="true">→</span></Link>
            <Link href={`/profile/notes?lesson=${lesson.slug}`} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-[#175a67] bg-[#fffaf0] px-5 py-3 !text-[#175a67] shadow-sm transition hover:bg-[#e3efeb] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#175a67]">Write a study note <span aria-hidden="true">↗</span></Link>
          </nav>
          <div className="learn-top-bar">
            <Link href={trackHref} className="learn-back" prefetch={false}>
              ← {isHsk ? trackLabel : "All adventures"}
            </Link>
            <div className="learn-top-controls">
              <div
                className="learn-size-switcher"
                role="group"
                aria-label="Lesson text size"
              >
                {TEXT_SIZE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    title={opt.title}
                    aria-pressed={textSize === opt.id}
                    className={`learn-size-btn ${
                      textSize === opt.id ? "learn-size-btn-active" : ""
                    }`}
                    onClick={() => handleTextSizeChange(opt.id)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <div className="learn-pinyin-wrap">
              <button
                type="button"
                role="switch"
                aria-checked={showPinyin}
                className={`learn-pinyin-toggle ${
                  ready && showPinyin && !nudgeDismissed
                    ? "learn-pinyin-toggle-nudged"
                    : ""
                }`}
                onClick={handleTogglePinyin}
              >
                <span className="learn-pinyin-dot" aria-hidden="true" />
                <span>Pinyin: {showPinyin ? "On" : "Off"}</span>
              </button>
              {ready && showPinyin && !nudgeDismissed && (
                <span className="learn-tap-finger" aria-hidden="true">
                  <span className="learn-tap-ring" />
                  <svg
                    viewBox="0 0 28 32"
                    width="24"
                    height="27"
                    fill="none"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path
                      d="M12 2.5C10.6 2.5 9.5 3.6 9.5 5V14.5L7.6 13.1C6.5 12.3 5 12.6 4.3 13.7C3.7 14.6 3.9 15.9 4.7 16.6L11.2 22.8C12.3 23.9 13.8 24.5 15.4 24.5H18.5C21.8 24.5 24.5 21.8 24.5 18.5V13.2C24.5 11.9 23.4 10.8 22.1 10.8C21.5 10.8 20.9 11 20.5 11.4C20.2 10.3 19.2 9.5 18 9.5C17.3 9.5 16.7 9.8 16.2 10.3C15.9 9.3 15 8.6 13.9 8.6C13.7 8.6 13.5 8.6 13.3 8.7V5C13.3 3.6 12.2 2.5 12 2.5Z"
                      fill="#fff8ea"
                      stroke="#28261f"
                      strokeWidth="1.9"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <path
                      d="M14.5 14V11.2M18 14.5V11.8M21.2 15.2V13.1"
                      stroke="#28261f"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              )}
              </div>
            </div>
          </div>

          <div className="learn-toast-stack" aria-live="polite">
            {ready && showPinyin && !nudgeDismissed && (
              <div className="learn-pinyin-nudge" role="status">
                <div className="learn-nudge-copy">
                  <LaoshiMascot mood="tip" size="xs" className="learn-nudge-mascot" />
                  <span>
                    <strong>Logan Laoshi’s tip:</strong> Use <strong>A / A+ / A++</strong> to resize text.
                    Try <strong>Pinyin Off</strong> when you’re ready to read Hanzi on its own.
                  </span>
                </div>
                <div className="learn-nudge-actions">
                  <button
                    type="button"
                    className="learn-nudge-btn"
                    onClick={handleTogglePinyin}
                  >
                    Try Pinyin Off →
                  </button>
                  <button
                    type="button"
                    className="learn-nudge-dismiss"
                    aria-label="Dismiss study controls tip"
                    onClick={dismissPinyinNudge}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            {ready && sizeToast && (
              <div className="learn-pinyin-nudge learn-pinyin-nudge-active" role="status">
                <div className="learn-nudge-copy">
                  <span className="learn-nudge-seal" lang="zh-CN">
                    字号
                  </span>
                  <span>{sizeToast}</span>
                </div>
                <button
                  type="button"
                  className="learn-nudge-dismiss"
                  aria-label="Dismiss size notification"
                  onClick={() => setSizeToast(null)}
                >
                  ×
                </button>
              </div>
            )}

            {ready && !showPinyin && hardModeToast && (
              <div className="learn-pinyin-nudge learn-pinyin-nudge-active" role="status">
                <div className="learn-nudge-copy">
                  <span className="learn-nudge-seal" lang="zh-CN">
                    高手
                  </span>
                  <span>
                    Hanzi-only mode on! Reading without training wheels — tap any word if you need a peek.
                  </span>
                </div>
                <button
                  type="button"
                  className="learn-nudge-dismiss"
                  aria-label="Dismiss notification"
                  onClick={() => setHardModeToast(false)}
                >
                  ×
                </button>
              </div>
            )}
          </div>

          <header className="learn-lesson-header">
            <div>
              <p className="learn-eyebrow">
                {isHsk ? `${trackLabel.toUpperCase()} · ` : ""}UNIT {lesson.unitNumber} · LESSON {lesson.number}
              </p>
              <h1>
                {lesson.title}
                <span lang="zh-CN">
                  <RubyText text={lesson.chinese} />
                </span>
              </h1>
              <p>
                <RubyText text={lesson.subtitle} />
              </p>
            </div>
            <div className="learn-stamp">
              {progressPending ? (
                <WebScreenSkeleton variant="stamp" label="Loading stamps" className="w-full" decorative />
              ) : <>
                {done.length}
                <span>{lessonCompleted ? "✓ Completed" : `of ${lesson.steps.length} stamps`}</span>
              </>}
            </div>
          </header>

        {progressNotice ? (
          <p className="learn-storage" role="status">{progressNotice}</p>
        ) : progressPending && (
          <WebScreenSkeleton variant="line" className="learn-storage" label="Loading your progress…" />
        )}

        {wordStorageError && <p role="alert">Your Word Bank changes aren’t saved yet. Keep this page open.</p>}
        {loadError && <p role="alert">Couldn’t load your saved progress. <button type="button" onClick={() => retryLoad.current()}>Retry loading progress</button></p>}
        {saveState === "error" && <button type="button" onClick={retrySave}>Retry saving</button>}

        <nav ref={activityTrailRef} className="learn-trail" aria-label="Lesson activities">
          {lesson.steps.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              aria-current={idx === index ? "step" : undefined}
              onClick={() => setIndex(idx)}
            >
              <span>{done.includes(item.id) ? "✓" : idx + 1}</span>
              <span className="learn-trail-label">{item.title}</span>
            </button>
          ))}
          <Link href={revisionHref} className="learn-trail-revision" prefetch={false}>
            Lesson revision <span aria-hidden="true">→</span>
          </Link>
        </nav>

        {lessonCompleted && (
          <aside className="learn-completion" aria-labelledby="lesson-completion-title">
            <LaoshiMascot mood="clap" size="sm" />
            <div className="learn-completion-copy">
              <p className="learn-completion-label">✓ COMPLETED · ALL {lesson.steps.length} STAMPS COLLECTED</p>
              <h2 id="lesson-completion-title">Well done! You’ve completed this lesson.</h2>
              <p>Logan Laoshi is cheering you on. Try another lesson, or practise this one again to build your confidence.</p>
              <div className="learn-completion-actions">
                {nextLesson ? (
                  <Link href={`/learn/${nextLesson.slug}`} className="learn-action" prefetch={false}>
                    Next lesson: {nextLesson.title} →
                  </Link>
                ) : (
                  <Link href={trackHref} className="learn-action" prefetch={false}>Explore more lessons →</Link>
                )}
                <button
                  type="button"
                  className="learn-secondary-btn"
                  onClick={() => {
                    setIndex(0);
                    setPracticeRound((round) => round + 1);
                    requestAnimationFrame(() => {
                      headingRef.current?.focus({ preventScroll: true });
                      headingRef.current?.scrollIntoView({ block: "start" });
                    });
                  }}
                >
                  Practise this lesson again
                </button>
                {nextLesson && <Link href={trackHref} className="learn-completion-link" prefetch={false}>Choose another lesson</Link>}
              </div>
              <p className="learn-completion-saved">Your completion stamps stay saved when you practise again.</p>
              {vocabularyDeckReady ? <Link
                href={`/vocabulary?track=${lesson.trackId ?? "elementary-1"}&lesson=${lesson.number}`}
                className="learn-completion-link"
                prefetch={false}
              >
                Review this lesson’s flashcards →
              </Link> : wordStepIndex >= 0 && (
                <button type="button" className="learn-completion-link" onClick={openWordPocket}>Practise this lesson’s words →</button>
              )}
            </div>
          </aside>
        )}

        <section className="learn-panel" key={`${step.id}-${practiceRound}`}>
          <p className="learn-eyebrow">{step.eyebrow}</p>
          <h2 ref={headingRef} tabIndex={-1}>
            <RubyText text={step.title} />
          </h2>
          <p className="learn-intro">
            <RubyText text={step.intro} />
          </p>

          {step.kind === "phonetics" && lesson.phonetics && (
            <PhoneticsLab phonetics={lesson.phonetics} />
          )}
          {characterDrills?.set?.activity === step.id && <CharacterDrillLink slug={lesson.slug} drills={characterDrills} />}
          {step.kind === "words" && <WordPocket lesson={lesson} characterDrills={characterDrills} initialWord={initialWord}
            savedWords={savedWords} onToggleSavedWord={handleToggleSavedWord} />}
          {step.kind === "grammar" && lesson.grammar && (
            <GrammarNotes points={lesson.grammar} />
          )}
          {step.kind === "pattern" && lesson.pattern && (
            <PatternPlayground pattern={lesson.pattern} />
          )}
          {step.kind === "dialogue" && <Conversation lesson={lesson} savedWords={savedWords} onToggleSavedWord={handleToggleSavedWord} />}
          {!characterDrills?.set && hasCharacterLabSet && (step.kind === "characters" || step.kind === "writing") && (
            <Link href={`/learn/characters?lesson=${encodeURIComponent(lesson.slug)}`} prefetch={false} className="learn-completion-link">
              Practise this lesson’s characters in Character Lab →
            </Link>
          )}
          {step.kind === "characters" && lesson.characters && (
            <CharacterLab characters={lesson.characters} />
          )}
          {step.kind === "builder" && lesson.builders && (
            <SentenceBuilder items={lesson.builders} />
          )}
          {step.kind === "exercises" && lesson.exercises && (
            <ExerciseWorkbook items={lesson.exercises} />
          )}
          {step.kind === "phrases" && lesson.phrases && (
            <DailyPhrases phrases={lesson.phrases} />
          )}
          {step.kind === "writing" && lesson.writing && (
            <LessonWritingActivity key={writingDraftKey(userId,lesson.slug,step.id)}
              userId={userId} lessonSlug={lesson.slug} activityId={step.id} task={lesson.writing}
              onEngage={() => { interacted.current = true; }} />
          )}
          {step.kind === "challenge" && (
            <Challenge
              lesson={lesson}
              nextLesson={nextLesson}
              unitCheckpoint={unitCheckpoint}
              vocabularyDeckReady={vocabularyDeckReady}
              onOpenWordPocket={wordStepIndex >= 0 ? openWordPocket : undefined}
              completedSteps={done}
              onContinue={setIndex}
              onPass={markComplete}
            />
          )}

          <div className="learn-bottom">
            <button
              type="button"
              disabled={index === 0}
              onClick={() => setIndex((prev) => prev - 1)}
            >
              ← Previous
            </button>

            {step.kind !== "challenge" && (
              <button
                type="button"
                className="learn-action"
                disabled={!ready}
                onClick={() => {
                  markComplete();
                  setIndex((prev) => Math.min(prev + 1, lesson.steps.length - 1));
                }}
              >
                I practised this · collect stamp →
              </button>
            )}

            {step.kind === "challenge" && lessonCompleted && (
              <Link href={trackHref} className="learn-action" prefetch={false}>
                {isHsk ? `Back to ${trackLabel} →` : "Back to adventures →"}
              </Link>
            )}
          </div>
        </section>
      </div>
    </main>
    </PinyinProvider>
  );
}
