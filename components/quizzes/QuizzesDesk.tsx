"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BookOpen, Headphones, Sparkles, Timer } from "lucide-react";
import { ExamType } from "@/generated/prisma/enums";
import "./quizzes-desk.css";

export type CheckpointCardData = {
  id: string;
  slug: string;
  title: string;
  description: string;
  hskLevel: number;
  unitNumber: number;
  lessonRange: string;
  duration: number;
  questionCount: number;
  subjects: string[];
};

export type SkillDrillCardData = {
  id: string;
  slug: string;
  title: string;
  examType: ExamType;
  categoryName: string;
  duration: number;
  questionCount: number;
  isFree: boolean;
};

const LEVEL_SEALS: Record<number, string> = {
  1: "一级",
  2: "二级",
  3: "三级",
  4: "四级",
  5: "五级",
  6: "六级",
};

const DRILL_META: Record<ExamType, { label: string; icon: typeof Headphones }> = {
  [ExamType.HSK_MOCK]: { label: "HSK Practice", icon: Sparkles },
  [ExamType.LISTENING_QUIZ]: { label: "Listening Drill", icon: Headphones },
  [ExamType.READING_QUIZ]: { label: "Reading & Grammar", icon: BookOpen },
  [ExamType.VOCABULARY_QUIZ]: { label: "Vocabulary Quiz", icon: Sparkles },
};

export function QuizzesDesk({
  checkpoints,
  skillDrills,
  initialLevel,
}: {
  checkpoints: CheckpointCardData[];
  skillDrills: SkillDrillCardData[];
  initialLevel?: number;
}) {
  const levels = useMemo(() => {
    const unique = Array.from(new Set(checkpoints.map((c) => c.hskLevel))).sort((a, b) => a - b);
    return unique;
  }, [checkpoints]);

  const [selectedLevel, setSelectedLevel] = useState<number | "all">(() =>
    initialLevel && levels.includes(initialLevel) ? initialLevel : "all",
  );

  const visibleCheckpoints = useMemo(() => {
    if (selectedLevel === "all") return checkpoints;
    return checkpoints.filter((c) => c.hskLevel === selectedLevel);
  }, [checkpoints, selectedLevel]);

  const levelRangeLabel =
    levels.length > 1
      ? `HSK ${levels[0]}–${levels[levels.length - 1]}`
      : levels.length === 1
        ? `HSK ${levels[0]}`
        : "HSK";

  return (
    <main className="qdesk-stage">
      <div className="qdesk-wrap">
        <header className="qdesk-hero">
          <div>
            <p className="qdesk-eyebrow">Assessment Desk · Checkpoints &amp; Drills</p>
            <h1>Focused Chinese Quizzes</h1>
            <p>
              Timed 5-minute unit test booklets and targeted skill drills designed to bridge your
              Mandario lessons and timed HSK practice papers.
            </p>
          </div>
          <div className="qdesk-stats">
            <span className="qdesk-stat-pill">
              <Timer size={14} />
              <strong>{checkpoints.length}</strong> Unit Booklets ({levelRangeLabel})
            </span>
            {skillDrills.length > 0 && (
              <span className="qdesk-stat-pill">
                <Sparkles size={14} />
                <strong>{skillDrills.length}</strong> Skill Drills
              </span>
            )}
          </div>
        </header>

        {checkpoints.length > 0 && (
          <section className="qdesk-section">
            <div className="qdesk-section-head">
              <div>
                <p className="qdesk-section-kicker">{levelRangeLabel} Workbook Checkpoints</p>
                <h2 className="qdesk-section-title">5-Minute Unit Test Booklets</h2>
              </div>
              <Link className="qdesk-shelf-link" href="/learn?track=hsk" prefetch={false}>
                Browse HSK Bookshelves →
              </Link>
            </div>

            {levels.length > 1 && (
              <div className="qdesk-tabs" role="tablist" aria-label="Filter checkpoints by HSK level">
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedLevel === "all"}
                  data-active={selectedLevel === "all"}
                  className="qdesk-tab"
                  onClick={() => setSelectedLevel("all")}
                >
                  All Levels
                  <span className="qdesk-tab-count">{checkpoints.length}</span>
                </button>
                {levels.map((lvl) => {
                  const count = checkpoints.filter((c) => c.hskLevel === lvl).length;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      role="tab"
                      aria-selected={selectedLevel === lvl}
                      data-active={selectedLevel === lvl}
                      className="qdesk-tab"
                      onClick={() => setSelectedLevel(lvl)}
                    >
                      HSK {lvl}
                      <span className="qdesk-tab-count">{count}</span>
                    </button>
                  );
                })}
              </div>
            )}

            <div className="qdesk-booklet-grid">
              {visibleCheckpoints.map((cp) => (
                <article
                  key={cp.id}
                  className="qdesk-booklet"
                  data-level={cp.hskLevel}
                >
                  <div>
                    <div className="qdesk-booklet-band">
                      <div className="qdesk-booklet-meta">
                        <span className="qdesk-seal" aria-hidden="true">
                          {LEVEL_SEALS[cp.hskLevel] ?? `H${cp.hskLevel}`}
                        </span>
                        <div className="qdesk-band-label">
                          <span className="qdesk-band-level">
                            HSK {cp.hskLevel} · Unit {cp.unitNumber}
                          </span>
                          <span className="qdesk-band-range">{cp.lessonRange}</span>
                        </div>
                      </div>
                      <span className="qdesk-ticket">
                        <Timer size={12} />
                        {cp.duration}m · {cp.questionCount}Q
                      </span>
                    </div>

                    <div className="qdesk-booklet-body">
                      <h3 className="qdesk-booklet-title">{cp.title}</h3>
                      {cp.description && (
                        <p className="qdesk-booklet-desc">{cp.description}</p>
                      )}
                      {cp.subjects.length > 0 && (
                        <div className="qdesk-chips">
                          {cp.subjects.map((subj) => (
                            <span className="qdesk-chip" key={subj}>
                              {subj}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="qdesk-booklet-foot">
                    <Link
                      className="qdesk-btn-primary"
                      href={`/exam/${cp.slug}`}
                      prefetch={false}
                    >
                      Start checkpoint <ArrowRight size={14} />
                    </Link>
                    <Link
                      className="qdesk-btn-secondary"
                      href={`/learn?track=hsk-${cp.hskLevel}&unit=${cp.unitNumber}#syllabus`}
                      prefetch={false}
                    >
                      Review Lessons
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {skillDrills.length > 0 && (
          <section className="qdesk-section">
            <div className="qdesk-section-head">
              <div>
                <p className="qdesk-section-kicker">Targeted Practice Slips</p>
                <h2 className="qdesk-section-title">Focused Skill Drills</h2>
              </div>
            </div>

            <div className="qdesk-drill-grid">
              {skillDrills.map((quiz) => {
                const meta = DRILL_META[quiz.examType];
                const Icon = meta.icon;
                return (
                  <article className="qdesk-drill" key={quiz.id}>
                    <div>
                      <div className="qdesk-drill-top">
                        <span className="qdesk-drill-badge">
                          <Icon size={13} />
                          {meta.label}
                        </span>
                        <span className="text-xs font-bold text-zinc-500">
                          {quiz.isFree ? "Free" : "Included"}
                        </span>
                      </div>
                      <h3 className="qdesk-drill-title">{quiz.title}</h3>
                      <p className="qdesk-drill-meta">
                        {quiz.categoryName} · {quiz.duration} min · {quiz.questionCount} questions
                      </p>
                    </div>

                    <div className="mt-5">
                      <Link
                        className="qdesk-btn-primary w-full"
                        href={`/exam/${quiz.slug}`}
                        prefetch={false}
                      >
                        Start drill <ArrowRight size={14} />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
