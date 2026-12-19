"use client";

import { useState } from "react";
import { MiniCourseQuestion } from "@/components/learn/MiniCourseQuestion";
import { LessonStampBurst } from "@/components/learn/LessonStampBurst";
import { useMiniCourseProgress } from "@/components/learn/MiniCourseProgress";
import type { MiniChapter } from "@/lib/mini-course-catalog";

export function ChapterPractice({ chapter, practiceUrl }: { chapter: MiniChapter; practiceUrl: string | null }) {
  const { mastered, available, collect } = useMiniCourseProgress();
  const earned = mastered.has(chapter.id);
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const [save, setSave] = useState<"idle" | "saving" | "error">("idle");
  const [showBurst, setShowBurst] = useState(false);
  const complete = chapter.questions.every((_, index) => answers[index] !== undefined);

  async function collectStamp() {
    if (!complete || !available || save === "saving" || earned) return;
    setSave("saving");
    try {
      await collect(chapter.id, chapter.questions.map((_, index) => answers[index]));
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        setShowBurst(true);
      }
      setSave("idle");
    } catch {
      setSave("error");
    }
  }

  return (
    <>
      {showBurst && <LessonStampBurst onFinish={() => setShowBurst(false)} />}
      <h3 className="mt-8 font-serif text-2xl text-ink">Practice</h3>
      <div className="divide-y divide-ink/15">
        {chapter.questions.map((question, index) => (
          <MiniCourseQuestion
            key={question.prompt}
            question={question}
            reading={chapter.examples.find(([, text]) => text === question.clip)?.[2]}
            audioUrl={practiceUrl}
            onCorrect={(answer) => setAnswers((previous) => ({ ...previous, [index]: answer }))}
          />
        ))}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        {earned ? (
          <span role="status" className="rounded-full border-2 border-dashed border-vermilion-600 bg-vermilion-50 px-4 py-2 font-semibold text-vermilion-700">
            ✓ Chapter mastered
          </span>
        ) : (
          <>
            {available && (
              <button type="button" className="learn-action disabled:opacity-50"
                disabled={!complete || save === "saving"} onClick={collectStamp}>
                {save === "saving" ? "Saving stamp…" : "Collect stamp"}
              </button>
            )}
            <p role="status" className="text-sm">
              {!available ? "Stamp saving is unavailable right now." :
                save === "error" ? "Your stamp couldn’t be saved. Try again." :
                !complete ? "Answer both questions correctly to collect this stamp." : null}
            </p>
          </>
        )}
      </div>
    </>
  );
}
