"use client";

import Link from "next/link";
import { useState } from "react";

import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import type { ChineseLesson } from "@/lib/chinese-course-types";
import { gradeLessonAnswer } from "@/lib/chinese-course-exercises";
import { RubyText } from "./shared";

export type NextLesson = Pick<ChineseLesson, "slug" | "title" | "number">;

export function Challenge({
  lesson,
  nextLesson,
  unitCheckpoint,
  vocabularyDeckReady,
  completedSteps,
  onContinue,
  onPass,
  onOpenWordPocket,
}: {
  lesson: ChineseLesson;
  nextLesson: NextLesson | null;
  unitCheckpoint?: { slug: string; unitNumber: number } | null;
  vocabularyDeckReady: boolean;
  completedSteps?: readonly string[];
  onContinue?: (index: number) => void;
  onPass: () => void;
  onOpenWordPocket?: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<number | null>(null);
  const [finished, setFinished] = useState(false);

  const question = lesson.questions[index];
  const correct = answer !== null && gradeLessonAnswer(question, answer);

  if (finished) {
    const unfinished = completedSteps ? lesson.steps.findIndex(step => !completedSteps.includes(step.id)) : -1;
    if (unfinished >= 0 && onContinue) {
      return (
        <div className="learn-celebrate">
          <LaoshiMascot size="sm" />
          <h3>Checkpoint passed!</h3>
          <p>You earned the checkpoint stamp. Finish the remaining activities to complete this lesson.</p>
          <button className="learn-action" type="button" onClick={() => onContinue(unfinished)}>
            Continue: {lesson.steps[unfinished].title} →
          </button>
        </div>
      );
    }

    return (
      <div className="learn-celebrate learn-celebrate-seal">
        <div className="learn-seal-stage" aria-hidden="true">
          <span className="learn-seal-ripple" />
          <span className="learn-seal-ripple learn-seal-ripple-2" />
          <span className="learn-petal learn-petal-1" />
          <span className="learn-petal learn-petal-2" />
          <span className="learn-petal learn-petal-3" />
          <span className="learn-petal learn-petal-4" />
          <span className="learn-petal learn-petal-5" />
          <span className="learn-petal learn-petal-6" />
          <svg
            className="learn-seal-stamp"
            viewBox="0 0 120 120"
            fill="none"
          >
            <rect
              x="8"
              y="8"
              width="104"
              height="104"
              rx="14"
              stroke="#bd4938"
              strokeWidth="4"
              fill="rgba(189, 73, 56, 0.08)"
            />
            <rect
              x="16"
              y="16"
              width="88"
              height="88"
              rx="9"
              stroke="#bd4938"
              strokeWidth="1.5"
              strokeDasharray="4 3"
            />
            <text
              x="60"
              y="55"
              textAnchor="middle"
              fill="#bd4938"
              fontSize="30"
              fontFamily="Georgia, serif"
              fontWeight="700"
              letterSpacing="4"
            >
              完成
            </text>
            <text
              x="60"
              y="84"
              textAnchor="middle"
              fill="#bd4938"
              fontSize="11"
              fontWeight="800"
              letterSpacing="2.5"
            >
              STAMPED
            </text>
          </svg>
        </div>

        <LaoshiMascot size="md" />
        <p className="learn-celebrate-eyebrow">
          LESSON {lesson.number} · {lesson.chinese}
        </p>
        <h3>Mission accomplished!</h3>
        <p>You worked through every situation. Take your new Chinese into the world.</p>
        <div className="learn-celebrate-actions">
          <button
            type="button"
            className="learn-secondary-btn"
            onClick={() => {
              setIndex(0);
              setAnswer(null);
              setFinished(false);
            }}
          >
            Play the mission again
          </button>
          {vocabularyDeckReady ? <Link
            href={`/vocabulary?track=${lesson.trackId ?? "elementary-1"}&lesson=${lesson.number}`}
            className="learn-secondary-btn"
            prefetch={false}
          >
            Practice these words in Flashcards →
          </Link> : onOpenWordPocket && <button type="button" className="learn-secondary-btn" onClick={onOpenWordPocket}>Practise this lesson’s words →</button>}
          {unitCheckpoint && (
            <Link
              href={`/exam/${unitCheckpoint.slug}`}
              className="learn-action"
              prefetch={false}
            >
              Take Unit {unitCheckpoint.unitNumber} Checkpoint (5 min) →
            </Link>
          )}
          {nextLesson && (
            <Link href={`/learn/${nextLesson.slug}`} className="learn-action" prefetch={false}>
              Next: Lesson {nextLesson.number} · {nextLesson.title} →
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="learn-challenge">
      <small>
        Situation {index + 1} / {lesson.questions.length}
      </small>
      <h3>
        <RubyText text={question.prompt} />
      </h3>
      {question.chinese && (
        <p lang="zh-CN" className="learn-hanzi">
          <RubyText text={question.chinese} />
        </p>
      )}
      <div className="learn-answers">
        {question.options.map((option, idx) => (
          <button
            key={idx}
            type="button"
            aria-pressed={answer === idx}
            disabled={correct}
            onClick={() => setAnswer(idx)}
          >
            <span>{String.fromCharCode(65 + idx)}</span>
            <span className="learn-option-text">
              <RubyText text={option.text} />
            </span>
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {answer !== null && (
          <p className="learn-note">
            {correct ? "✦ " : "Try another: "}
            <RubyText text={question.options[answer].explanation} />
          </p>
        )}
      </div>
      {correct && (
        <button
          type="button"
          className="learn-action"
          onClick={() => {
            if (index === lesson.questions.length - 1) {
              setFinished(true);
              onPass();
            } else {
              setIndex((prev) => prev + 1);
              setAnswer(null);
            }
          }}
        >
          {index === lesson.questions.length - 1
            ? "Collect your mission stamp"
            : "Next situation →"}
        </button>
      )}
    </div>
  );
}

