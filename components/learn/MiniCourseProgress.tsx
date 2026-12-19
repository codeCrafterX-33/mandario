"use client";

import { createContext, type ReactNode, useContext, useState } from "react";

type Progress = {
  available: boolean;
  mastered: ReadonlySet<string>;
  collect: (chapterId: string, answers: string[]) => Promise<void>;
};

const ProgressContext = createContext<Progress | null>(null);

export function MiniCourseProgress({ children, courseId, userId, initialMastered }: {
  children: ReactNode;
  courseId: string;
  userId: string | null;
  initialMastered: string[];
}) {
  const [mastered, setMastered] = useState(() => new Set(initialMastered));

  async function collect(chapterId: string, answers: string[]) {
    if (!userId) throw new Error("Stamp saving is unavailable");
    const response = await fetch("/api/learn/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "mini-course-stamp",
        courseId,
        expectedUserId: userId,
        chapterId,
        answers,
      }),
    });
    if (!response.ok) throw new Error("Stamp save failed");
    const { completedSteps }: { completedSteps: string[] } = await response.json();
    setMastered((previous) => new Set([...previous, ...completedSteps]));
  }

  return (
    <ProgressContext.Provider value={{ available: Boolean(userId), mastered, collect }}>
      {children}
    </ProgressContext.Provider>
  );
}

export function useMiniCourseProgress() {
  const progress = useContext(ProgressContext);
  if (!progress) throw new Error("Mini-course progress provider is missing");
  return progress;
}

export function MiniCourseStampCount({ chapterIds }: { chapterIds: string[] }) {
  const { mastered, available } = useMiniCourseProgress();
  if (!available) return null;
  const count = chapterIds.filter((id) => mastered.has(id)).length;
  return (
    <div className="learn-stamp mx-auto mt-5 [--accent:theme(colors.vermilion.700)]" role="status">
      {count}
      <span>of {chapterIds.length} stamps</span>
    </div>
  );
}

export function MiniCourseMasteredMark({ chapterId }: { chapterId: string }) {
  const { mastered } = useMiniCourseProgress();
  if (!mastered.has(chapterId)) return null;
  return (
    <span className="ml-2 inline-block rounded-full bg-vermilion-50 px-2 py-1 text-xs font-semibold text-vermilion-700">
      ✓ Mastered
    </span>
  );
}
