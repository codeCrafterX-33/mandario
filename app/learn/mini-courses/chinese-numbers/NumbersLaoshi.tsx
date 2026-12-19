"use client";

import { useMiniCourseProgress } from "@/components/learn/MiniCourseProgress";
import { LaoshiMascot } from "@/components/mascot/LaoshiMascot";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";

export function NumbersLaoshi({ chapterIds }: { chapterIds: string[] }) {
  const { mastered } = useMiniCourseProgress();
  if (!chapterIds.every((id) => mastered.has(id))) {
    return (
      <div className="mb-8">
        <LaoshiMessage>
          Say each number aloud after you hear it. Try counting a few things around you in Mandarin.
        </LaoshiMessage>
      </div>
    );
  }

  return (
    <aside className="learn-completion mb-8" aria-labelledby="numbers-completion-title">
      <LaoshiMascot mood="clap" size="sm" />
      <div className="learn-completion-copy">
        <p className="learn-completion-label">✓ All {chapterIds.length} stamps collected</p>
        <h2 id="numbers-completion-title">Well done! You’ve completed Chinese Numbers.</h2>
        <p>Logan Laoshi is cheering you on. Try saying a price, a date, or the time in Mandarin.</p>
      </div>
    </aside>
  );
}
