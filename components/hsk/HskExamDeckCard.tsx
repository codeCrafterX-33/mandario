"use client";

import { useRef } from "react";
import Link from "next/link";
import { BookOpen, Headphones, Sparkles } from "lucide-react";
import type { HskExamSummary } from "./HskNovuExperience";

type CardTheme = {
  bg: string;
  accent: string;
};

function themeForExam(exam: HskExamSummary): CardTheme {
  const isFree = exam.price === 0;
  if (exam.hskLevel === 1 || isFree) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(52, 211, 153, 0.34), transparent 54%), linear-gradient(135deg, #0d3a2f 0%, #0f1822 100%)",
      accent: "#34d399",
    };
  }
  if (exam.hskLevel === 2) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(251, 191, 36, 0.36), transparent 54%), linear-gradient(135deg, #3f290b 0%, #1a1714 100%)",
      accent: "#fbbf24",
    };
  }
  if (exam.hskLevel === 3) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(96, 165, 250, 0.36), transparent 54%), linear-gradient(135deg, #132c52 0%, #0f172a 100%)",
      accent: "#60a5fa",
    };
  }
  if (exam.hskLevel && exam.hskLevel >= 4) {
    return {
      bg: "radial-gradient(circle at 86% 16%, rgba(244, 114, 182, 0.34), transparent 54%), linear-gradient(135deg, #321847 0%, #151828 100%)",
      accent: "#f472b6",
    };
  }
  return {
    bg: "radial-gradient(circle at 86% 16%, rgba(94, 234, 212, 0.3), transparent 54%), linear-gradient(135deg, #134e4a 0%, #162235 100%)",
    accent: "#5eead4",
  };
}

function ExamIcon({ exam }: { exam: HskExamSummary }) {
  const titleLower = exam.title.toLowerCase();
  if (titleLower.includes("listening")) {
    return <Headphones size={15} />;
  }
  if (titleLower.includes("reading") || titleLower.includes("grammar")) {
    return <BookOpen size={15} />;
  }
  return <Sparkles size={15} />;
}

export function HskExamDeckCard({ exam, kind = "exam", paper = false }: { exam: HskExamSummary; kind?: "exam" | "quiz"; paper?: boolean }) {
  const cardRef = useRef<HTMLAnchorElement | null>(null);
  const theme = themeForExam(exam);
  const isFree = exam.price === 0;
  const primarySubject = exam.subjects[0];

  const handleMouseMove = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rx = (0.5 - py) * 9;
    const ry = (px - 0.5) * 9;

    el.classList.add("hovering");
    el.style.setProperty("--rx", `${rx.toFixed(2)}deg`);
    el.style.setProperty("--ry", `${ry.toFixed(2)}deg`);
    el.style.setProperty("--ty", "-2px");
    el.style.setProperty("--mx", `${Math.round(px * 100)}%`);
    el.style.setProperty("--my", `${Math.round(py * 100)}%`);
  };

  const handleMouseLeave = () => {
    const el = cardRef.current;
    if (!el) return;
    el.classList.remove("hovering");
    el.style.setProperty("--rx", "0deg");
    el.style.setProperty("--ry", "0deg");
    el.style.setProperty("--ty", "0px");
    el.style.setProperty("--mx", "50%");
    el.style.setProperty("--my", "50%");
  };

  return (
    <Link
      className={`exam-deck-card${paper ? " exam-deck-paper" : ""}`}
      href={`/exam/${exam.slug}`}
      onMouseLeave={handleMouseLeave}
      onMouseMove={handleMouseMove}
      ref={cardRef}
      style={paper ? undefined : {
        backgroundImage: theme.bg,
        borderColor: "rgba(255, 255, 255, 0.14)",
      }}
    >
      <span aria-hidden="true" className="exam-deck-sheen" />
      {paper ? <span aria-hidden="true" className="exam-deck-paper-seal">汉</span> : null}

      <div className="exam-deck-top">
        <span
          className="exam-deck-meta-pill"
          style={paper ? undefined : {
            borderColor: `${theme.accent}55`,
            color: theme.accent,
          }}
        >
          {exam.hskLevel ? `HSK ${exam.hskLevel}` : "General"}
          {primarySubject ? ` · ${primarySubject}` : ""}
        </span>

        <div className="exam-deck-top-right">
          {isFree ? (
            <span className="exam-deck-access-pill is-free" style={paper ? undefined : { backgroundColor: theme.accent }}>
              Free
            </span>
          ) : (
            <span className="exam-deck-access-pill">
              Approval required
            </span>
          )}
          <span aria-hidden="true" className="exam-deck-icon-dot">
            <ExamIcon exam={exam} />
          </span>
        </div>
      </div>

      <div className="exam-deck-main">
        <h4 className="exam-deck-title">{exam.title}</h4>
        {exam.subjects.length ? (
          <p className="exam-deck-desc">{exam.subjects.join(" · ")}</p>
        ) : null}
      </div>

      <div className="exam-deck-foot">
        <span className="exam-deck-formula">
          {exam.duration} MIN · {exam.questionCount} QUESTIONS
        </span>
        <span className="exam-deck-cue">Open {kind} →</span>
      </div>
    </Link>
  );
}
