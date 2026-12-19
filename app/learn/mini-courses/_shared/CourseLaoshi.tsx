"use client";

import { useEffect, useRef } from "react";
import { courseMastery } from "@/lib/mini-course-catalog";
import { CourseMasteryStamp } from "@/components/learn/CourseMasteryStamp";
import { useMiniCourseProgress } from "@/components/learn/MiniCourseProgress";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";

export function CourseLaoshi({ chapterIds, title, tip, review }: { chapterIds: string[]; title: string; tip: string; review: string }) {
  const { mastered, justCollected } = useMiniCourseProgress();
  const complete = courseMastery(chapterIds, mastered).mastered && mastered.has("final-quiz");
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (complete && justCollected === "final-quiz") {
      heading.current?.focus({ preventScroll: true });
      heading.current?.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }, [complete, justCollected]);
  if (!complete) {
    return (
      <div className="mb-8">
        <LaoshiMessage>
          {tip}
        </LaoshiMessage>
      </div>
    );
  }

  return (
    <aside className="learn-completion mb-8" aria-labelledby="course-completion-title">
      <LaoshiMascot mood={justCollected === "final-quiz" ? "clap" : "tip"} size="sm" />
      <div className="learn-completion-copy">
        <CourseMasteryStamp title={title} />
        <h2 id="course-completion-title" ref={heading} tabIndex={-1}>Final quiz passed</h2>
        <p>Logan Laoshi is cheering you on. {review}</p>
      </div>
    </aside>
  );
}
