"use client";

import { courseMastery } from "@/lib/mini-course-catalog";
import { useRouter } from "next/navigation";
import { createContext, type ReactNode, useContext, useState } from "react";

type Progress = {
  available: boolean;
  userId: string | null;
  saveQuiz: (steps: string[]) => void;
  justCollected: string | null;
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
  const router = useRouter();
  const [justCollected, setJustCollected] = useState<string | null>(null);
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
    if (!completedSteps.includes(chapterId)) throw new Error("Missing saved stamp");
    setJustCollected(chapterId);
    router.refresh();
    setMastered((previous) => new Set([...previous, ...completedSteps]));
  }

  return (
    <ProgressContext.Provider value={{ available: Boolean(userId), userId, mastered, collect, justCollected, saveQuiz(steps) {
      setMastered(previous => new Set([...previous, ...steps]));
      router.refresh();
    } }}>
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
  const count = courseMastery(chapterIds, mastered).stamps.length;
  return (
    <div className="learn-stamp [--accent:theme(colors.vermilion.700)]" role="status">
      {count}
      <span>of {chapterIds.length} stamps</span>
    </div>
  );
}
