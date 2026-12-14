"use client";

import Link from "next/link";
import { useCourseSave } from "./useCourseSave";
import { useEffect, useRef, useState } from "react";
import type { CourseTrackId, CourseUnit } from "@/lib/chinese-course-types";
import type { CourseRoadmapLesson } from "@/lib/course-preview";
import type { CourseResume } from "@/lib/course-resume";
import {
  courseProgressStorageKey,
  CourseProgress,
  completedLessonSteps,
  mergeCourseProgress,
  readCourseProgress,
} from "@/lib/chinese-course-progress";
import {
  savedWordsStorageKey,
  SavedWordEntry,
  readSavedWords,
} from "@/lib/chinese-tones";
import { applyCourseWordWrites, type CourseWordWrite } from "@/lib/course-word-outbox";
import { SavedWordsDeck } from "./SavedWordsDeck";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";

type PhaseFilter = {
  id: string;
  label: string;
  match?: string;
  unitNumber?: number;
};

const ELEMENTARY_PHASE_FILTERS: PhaseFilter[] = [
  { id: "phase-1", label: "Phase 1 · L1–10", match: "Phase 1" },
  { id: "phase-2", label: "Phase 2 · L11–20", match: "Phase 2" },
  { id: "phase-3", label: "Phase 3 · L21–30", match: "Phase 3" },
  { id: "all", label: "All 30 Lessons", match: "" },
];

export function CourseRoadmap({
  units,
  lessons,
  trackId = "elementary-1",
  initialUnit,
  accountUserId,
  resume,
  initialProgress,
  syllabusEyebrow = "30-LESSON ELEMENTARY SYLLABUS",
  syllabusHeading = "Table of Contents · Six Units",
}: {
  units: CourseUnit[];
  lessons: CourseRoadmapLesson[];
  trackId?: CourseTrackId;
  initialUnit?: number;
  accountUserId: string | null;
  resume: CourseResume | null;
  initialProgress: CourseProgress;
  syllabusEyebrow?: string;
  syllabusHeading?: string;
}) {
  const totalUnitLessons = units.reduce((sum, u) => sum + u.lessons.length, 0);
  // Elementary normally groups two units per phase. A checkpoint review link
  // should open exactly its five lessons, not the default first ten.
  const useUnitFilters = trackId !== "elementary-1" || units.some(unit => unit.number === initialUnit);
  const phaseFilters: PhaseFilter[] =
    useUnitFilters
      ? [
          ...units.map((u) => {
            const first = u.lessons[0]?.number;
            const last = u.lessons[u.lessons.length - 1]?.number;
            const range = first && last ? ` · L${first}–${last}` : "";
            return {
              id: `unit-${u.number}`,
              label: `Unit ${u.number}${range}`,
              unitNumber: u.number,
            };
          }),
          { id: "all", label: `All ${totalUnitLessons} Lessons` },
        ]
      : ELEMENTARY_PHASE_FILTERS;
  const [progress, setProgress] = useState<CourseProgress>(initialProgress);
  const [savedWords, setSavedWords] = useState<SavedWordEntry[]>([]);
  const [wordBankState, setWordBankState] = useState<"loading" | "ready" | "unavailable">("loading");
  const defaultPhase =
    initialUnit && phaseFilters.some((f) => f.id === `unit-${initialUnit}`)
      ? `unit-${initialUnit}`
      : trackId !== "elementary-1"
        ? "all"
        : "phase-1";
  const [activePhase, setActivePhase] = useState<string>(defaultPhase);
  const { save, saveState, retrySave, pendingWords, wordStorageError, wordSaveError } = useCourseSave(accountUserId);
  const removedWhileLoading = useRef(new Map<string, CourseWordWrite>());

  useEffect(() => {
    let cancelled = false;
    let local: CourseProgress = {};
    const wordsBeforeLoad = pendingWords();
    removedWhileLoading.current.clear();
    try {
      local = readCourseProgress(localStorage.getItem(courseProgressStorageKey(accountUserId)));
      setProgress(mergeCourseProgress(initialProgress, local));
      const localWords = readSavedWords(localStorage.getItem(savedWordsStorageKey(accountUserId)));
      const cached = applyCourseWordWrites(localWords, wordsBeforeLoad);
      setSavedWords(cached);
      if (cached.length) setWordBankState("ready");
    } catch {
      setProgress(initialProgress);
      setSavedWords([]);
    }
    if (!accountUserId) {
      setWordBankState("ready");
      return;
    }
    void fetch("/api/learn/progress")
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            authenticated?: boolean;
            userId?: string;
            progress?: CourseProgress;
            savedWords?: SavedWordEntry[];
          } | null,
        ) => {
          if (cancelled) return;
          if (!data?.authenticated || data.userId !== accountUserId) throw new Error("Word bank unavailable");
          const progressKey = courseProgressStorageKey(accountUserId);
          const wordsKey = savedWordsStorageKey(accountUserId);
          try {
            local = readCourseProgress(localStorage.getItem(progressKey));
          } catch { /* The account deck remains usable without browser storage. */ }
          if (data.progress) {
            const merged = mergeCourseProgress(data.progress, local);
            setProgress(merged);
            if (JSON.stringify(merged) !== JSON.stringify(data.progress)) {
              save({ type: "merge", progress: local });
            }
            try {
              localStorage.setItem(progressKey, JSON.stringify(merged));
            } catch {
              // Ignore storage error
            }
          }
          if (Array.isArray(data.savedWords)) {
            const mergedWords = applyCourseWordWrites(data.savedWords, [
              ...wordsBeforeLoad, ...pendingWords(), ...removedWhileLoading.current.values(),
            ]);
            removedWhileLoading.current.clear();
            setSavedWords(mergedWords);
            setWordBankState("ready");
            try {
              localStorage.setItem(wordsKey, JSON.stringify(mergedWords));
            } catch {
              // Ignore storage error
            }
          } else {
            throw new Error("Word bank unavailable");
          }
        },
      )
      .catch(() => {
        if (!cancelled) setWordBankState(state => state === "ready" ? state : "unavailable");
      });

    return () => {
      cancelled = true;
    };
  }, [accountUserId, initialProgress, pendingWords, save]);

  const handleRemoveSavedWord = (word: SavedWordEntry) => {
    const write: CourseWordWrite = { type: "word", action: "remove", word };
    const next = applyCourseWordWrites(savedWords, [write]);
    setSavedWords(next);
    removedWhileLoading.current.set(word.hanzi, write);
    if (accountUserId) save(write);
    try {
      localStorage.setItem(savedWordsStorageKey(accountUserId), JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
  };

  const totalStamps = lessons.reduce(
    (sum, lesson) => sum + lesson.steps.length,
    0,
  );
  const earnedStamps = lessons.reduce(
    (sum, lesson) => sum + completedLessonSteps(lesson, progress).length,
    0,
  );

  // Only infer a target from device stamps when there's no saved course history.
  const localLesson = !resume && earnedStamps > 0
    ? lessons.find(lesson => {
        const done = completedLessonSteps(lesson, progress).length;
        return done > 0 && done < lesson.steps.length;
      }) ?? lessons.find(lesson => completedLessonSteps(lesson, progress).length < lesson.steps.length)
    : undefined;
  const trail = resume ?? (localLesson && {
    href: `/learn/${localLesson.slug}`,
    action: "Continue lesson",
    lessonNumber: localLesson.number,
    lessonTitle: localLesson.title,
  });

  const selectedFilter =
    phaseFilters.find((f) => f.id === activePhase) ?? phaseFilters[0];
  const visibleUnits =
    selectedFilter.unitNumber !== undefined
      ? units.filter((u) => u.number === selectedFilter.unitNumber)
      : selectedFilter.match
        ? units.filter((u) => u.phase.startsWith(selectedFilter.match!))
        : units;

  const hskLevel = trackId.startsWith("hsk-")
    ? Number.parseInt(trackId.slice(4), 10)
    : null;
  const vocabHref = `/vocabulary?track=${trackId}`;
  const quizzesHref = hskLevel ? `/quizzes?level=${hskLevel}` : "/quizzes?track=elementary-1";
  const mockExamsHref = hskLevel ? `/hsk-exams?level=${hskLevel}` : "/hsk-exams";

  return (
    <>
      {wordStorageError && <p role="alert">Your Word Bank changes aren’t saved yet. Keep this page open.</p>}
      {saveState === "error" && <p role="alert">{wordSaveError || "Your changes could not be saved. Keep this page open."} <button type="button" onClick={retrySave}>Retry saving</button></p>}
      {earnedStamps > 0 && trail && (
        <div className="learn-resume-bar">
          <div>
            <p className="learn-eyebrow">YOUR STUDY TRAIL</p>
            <strong>
              {earnedStamps} of {totalStamps} stamps collected across{" "}
              {lessons.length} {lessons.length === 1 ? "lesson" : "lessons"}
            </strong>
          </div>
          <Link href={trail.href} className="learn-action" prefetch={false}>
            {trail.action} {trail.lessonNumber}: {trail.lessonTitle} →
          </Link>
        </div>
      )}

      <div className="learn-companion-strip" aria-label="Study tools">
        <Link href={vocabHref} className="learn-companion-card" prefetch={false}>
          <span className="learn-eyebrow">COMPANION · SRS</span>
          <strong>Vocabulary Studio</strong>
          <p>Drill HSK &amp; textbook words with spaced repetition.</p>
          <em>Open studio →</em>
        </Link>
        <Link href={quizzesHref} className="learn-companion-card" prefetch={false}>
          <span className="learn-eyebrow">COMPANION · DRILLS</span>
          <strong>Practice Quizzes</strong>
          <p>Quick listening, reading, and tone checks between chapters.</p>
          <em>Take a quiz →</em>
        </Link>
        <Link href={mockExamsHref} className="learn-companion-card" prefetch={false}>
          <span className="learn-eyebrow">YOUR PATH · HSK 1–6</span>
          <strong>HSK Mock Exams</strong>
          <p>Test your progress on real timed HSK papers after Unit 3 &amp; 6.</p>
          <em>Browse exams →</em>
        </Link>
      </div>

      <nav aria-label="Revision and notes" className="my-5 flex flex-wrap gap-5 font-bold">
        <Link href="/learn/revision" className="inline-flex min-h-11 items-center underline">Lesson revision books →</Link>
        <Link href="/profile/notes" className="inline-flex min-h-11 items-center underline">My Study Notes →</Link>
      </nav>
      <div id="word-bank" className="scroll-mt-24">
        <Link href="/vocabulary/word-bank" prefetch={false} className="mb-3 inline-flex min-h-11 items-center font-bold underline underline-offset-4">View all saved words →</Link>
        {wordBankState === "loading" ? (
          <WebScreenSkeleton variant="cards" label="Loading your saved words…" />
        ) : wordBankState === "unavailable" ? (
          <p role="alert">Your saved words couldn’t load. Try the full Word Bank above.</p>
        ) : (
          <SavedWordsDeck
            words={savedWords}
            trackId={trackId}
            onRemove={handleRemoveSavedWord}
          />
        )}
      </div>

      <div
        id="syllabus"
        className="learn-section-heading learn-roadmap-heading"
        style={{ scrollMarginTop: "96px" }}
      >
        <div>
          <p className="learn-eyebrow">{syllabusEyebrow}</p>
          <h2>{syllabusHeading}</h2>
        </div>
        <div className="learn-phase-tabs" role="tablist" aria-label={useUnitFilters ? "Filter syllabus by unit" : "Filter syllabus by phase"}>
          {phaseFilters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              role="tab"
              aria-selected={activePhase === filter.id}
              className="learn-phase-tab"
              onClick={() => setActivePhase(filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>

      <div className="learn-roadmap-grid">
        {visibleUnits.map((unit) => (
          <section
            key={unit.number}
            className={`learn-roadmap-unit learn-${unit.color}`}
          >
            <header className="learn-roadmap-unit-head">
              <div>
                <p className="learn-eyebrow">
                  UNIT {unit.number} · {unit.phase.toUpperCase()}
                </p>
                <h3>{unit.title}</h3>
                <p>{unit.subtitle}</p>
              </div>
              <span className="learn-unit-pill">
                Lessons {unit.lessons[0]?.number}–
                {unit.lessons[unit.lessons.length - 1]?.number}
              </span>
            </header>

            <div className="learn-roadmap-list">
              {unit.lessons.map((entry) => {
                const match = lessons.find((l) => l.slug === entry.slug);
                const doneCount =
                  match
                    ? completedLessonSteps(match, progress).length
                    : 0;
                const totalCount = match?.steps.length ?? 0;

                const rowContent = (
                  <>
                    <span className="learn-roadmap-num">
                      {entry.number}
                    </span>
                    <div className="learn-roadmap-main">
                      <div className="learn-roadmap-title">
                        <strong lang="zh-CN">{entry.chinese}</strong>
                        <span>{entry.title}</span>
                      </div>
                      <div className="learn-roadmap-tags">
                        {entry.grammarFocus.map((tag) => (
                          <span key={tag}>{tag}</span>
                        ))}
                      </div>
                    </div>
                    <div className="learn-roadmap-status">
                      {entry.status === "ready" ? (
                        <span className="learn-status-ready">
                          {totalCount > 0 && doneCount === totalCount
                            ? "✓ Done"
                            : doneCount > 0
                              ? `${doneCount}/${totalCount}`
                              : "Play ↗"}
                        </span>
                      ) : (
                        <span className="learn-status-soon">Planned</span>
                      )}
                    </div>
                  </>
                );

                return entry.status === "ready" ? (
                  <Link
                    key={entry.slug}
                    href={`/learn/${entry.slug}`}
                    className="learn-roadmap-row learn-roadmap-row-ready"
                    prefetch={false}
                  >
                    {rowContent}
                  </Link>
                ) : (
                  <div key={entry.slug} className="learn-roadmap-row">
                    {rowContent}
                  </div>
                );
              })}
            </div>

            {unit.milestone && (
              <div className="learn-milestone-card">
                <div>
                  <strong>{unit.milestone.title}</strong>
                  <p>{unit.milestone.summary}</p>
                </div>
                {unit.milestone.hskHref && unit.milestone.hskLinkLabel && (
                  <Link href={unit.milestone.hskHref} className="learn-action" prefetch={false}>
                    {unit.milestone.hskLinkLabel}
                  </Link>
                )}
              </div>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
