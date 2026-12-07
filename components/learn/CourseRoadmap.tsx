"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChineseLesson, CourseTrackId, CourseUnit } from "@/lib/chinese-course";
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
  toggleSavedWord,
} from "@/lib/chinese-tones";
import { SavedWordsDeck } from "./SavedWordsDeck";

const ELEMENTARY_PHASE_FILTERS = [
  { id: "phase-1", label: "Phase 1 · L1–10", match: "Phase 1" },
  { id: "phase-2", label: "Phase 2 · L11–20", match: "Phase 2" },
  { id: "phase-3", label: "Phase 3 · L21–30", match: "Phase 3" },
  { id: "all", label: "All 30 Lessons", match: "" },
] as const;

const HSK1_PHASE_FILTERS = [
  { id: "phase-1", label: "Unit 1 · L1–4", match: "Phase 1" },
  { id: "phase-2", label: "Unit 2 · L5–8", match: "Phase 2" },
  { id: "phase-3", label: "Unit 3 · L9–12", match: "Phase 3" },
  { id: "all", label: "All 12 Lessons", match: "" },
] as const;

export function CourseRoadmap({
  units,
  lessons,
  trackId = "elementary-1",
  syllabusEyebrow = "30-LESSON ELEMENTARY SYLLABUS",
  syllabusHeading = "Table of Contents · Six Units",
}: {
  units: CourseUnit[];
  lessons: ChineseLesson[];
  trackId?: CourseTrackId;
  syllabusEyebrow?: string;
  syllabusHeading?: string;
}) {
  const phaseFilters =
    trackId !== "elementary-1" ? HSK1_PHASE_FILTERS : ELEMENTARY_PHASE_FILTERS;
  const [progress, setProgress] = useState<CourseProgress>({});
  const [savedWords, setSavedWords] = useState<SavedWordEntry[]>([]);
  const [ready, setReady] = useState(false);
  const [activePhase, setActivePhase] = useState<string>(
    trackId !== "elementary-1" ? "all" : "phase-1",
  );
  const [storageUserId, setStorageUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let local: CourseProgress = {};
    let localWords: SavedWordEntry[] = [];
    try {
      local = readCourseProgress(localStorage.getItem(courseProgressStorageKey()));
      setProgress(local);
      localWords = readSavedWords(localStorage.getItem(savedWordsStorageKey()));
      setSavedWords(localWords);
    } catch {
      setProgress({});
      setSavedWords([]);
    }
    setReady(true);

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
          if (cancelled || !data?.authenticated) return;
          setStorageUserId(data.userId ?? null);
          const progressKey = courseProgressStorageKey(data.userId);
          const wordsKey = savedWordsStorageKey(data.userId);
          local = readCourseProgress(localStorage.getItem(progressKey));
          localWords = readSavedWords(localStorage.getItem(wordsKey));
          if (data.progress) {
            const merged = mergeCourseProgress(data.progress, local);
            setProgress(merged);
            try {
              localStorage.setItem(progressKey, JSON.stringify(merged));
            } catch {
              // Ignore storage error
            }
          }
          if (Array.isArray(data.savedWords)) {
            const byHanzi = new Map<string, SavedWordEntry>();
            for (const w of data.savedWords) byHanzi.set(w.hanzi, w);
            for (const w of localWords) if (!byHanzi.has(w.hanzi)) byHanzi.set(w.hanzi, w);
            const mergedWords = Array.from(byHanzi.values());
            setSavedWords(mergedWords);
            try {
              localStorage.setItem(wordsKey, JSON.stringify(mergedWords));
            } catch {
              // Ignore storage error
            }
          }
        },
      )
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const handleRemoveSavedWord = (word: SavedWordEntry) => {
    const next = toggleSavedWord(savedWords, word);
    setSavedWords(next);
    try {
      localStorage.setItem(savedWordsStorageKey(storageUserId), JSON.stringify(next));
    } catch {
      // Ignore storage error
    }
    void fetch("/api/learn/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "word",
        action: "remove",
        word,
      }),
    }).catch(() => {});
  };

  const totalStamps = lessons.reduce(
    (sum, lesson) => sum + lesson.steps.length,
    0,
  );
  const earnedStamps = lessons.reduce(
    (sum, lesson) => sum + completedLessonSteps(lesson, progress).length,
    0,
  );

  const resumeLesson =
    lessons.find((lesson) => {
      const done = completedLessonSteps(lesson, progress).length;
      return done > 0 && done < lesson.steps.length;
    }) ??
    lessons.find(
      (lesson) =>
        completedLessonSteps(lesson, progress).length < lesson.steps.length,
    ) ??
    lessons[0];

  const selectedFilter =
    phaseFilters.find((f) => f.id === activePhase) ?? phaseFilters[0];
  const visibleUnits = selectedFilter.match
    ? units.filter((u) => u.phase.startsWith(selectedFilter.match))
    : units;

  return (
    <>
      {ready && earnedStamps > 0 && resumeLesson && (
        <div className="learn-resume-bar">
          <div>
            <p className="learn-eyebrow">YOUR STUDY TRAIL</p>
            <strong>
              {earnedStamps} of {totalStamps} stamps collected across{" "}
              {lessons.length} live chapters
            </strong>
          </div>
          <Link href={`/learn/${resumeLesson.slug}`} className="learn-action" prefetch={false}>
            Continue Lesson {resumeLesson.number}: {resumeLesson.title} →
          </Link>
        </div>
      )}

      <div className="learn-companion-strip" aria-label="Study tools">
        <Link href="/vocabulary" className="learn-companion-card" prefetch={false}>
          <span className="learn-eyebrow">COMPANION · SRS</span>
          <strong>Vocabulary Studio</strong>
          <p>Drill HSK &amp; textbook words with spaced repetition.</p>
          <em>Open studio →</em>
        </Link>
        <Link href="/quizzes" className="learn-companion-card" prefetch={false}>
          <span className="learn-eyebrow">COMPANION · DRILLS</span>
          <strong>Practice Quizzes</strong>
          <p>Quick listening, reading, and tone checks between chapters.</p>
          <em>Take a quiz →</em>
        </Link>
        <Link href="/hsk-exams" className="learn-companion-card" prefetch={false}>
          <span className="learn-eyebrow">YOUR PATH · HSK 1–6</span>
          <strong>HSK Mock Exams</strong>
          <p>Test your progress on real timed HSK papers after Unit 3 &amp; 6.</p>
          <em>Browse exams →</em>
        </Link>
      </div>

      {ready && (
        <SavedWordsDeck
          words={savedWords}
          trackId={trackId}
          onRemove={handleRemoveSavedWord}
        />
      )}

      <div className="learn-section-heading learn-roadmap-heading">
        <div>
          <p className="learn-eyebrow">{syllabusEyebrow}</p>
          <h2>{syllabusHeading}</h2>
        </div>
        <div className="learn-phase-tabs" role="tablist" aria-label="Filter syllabus by phase">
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
                  ready && match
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
                          {ready && totalCount > 0 && doneCount === totalCount
                            ? "✓ Done"
                            : ready && doneCount > 0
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
