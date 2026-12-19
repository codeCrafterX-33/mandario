"use client";

import { type ReactNode, useEffect, useRef, useState } from "react";
import { stopAudioPlaybackGroup } from "@/components/exam/AudioPromptPlayer";
import { useMiniCourseProgress } from "@/components/learn/MiniCourseProgress";

export function ChapterTabs({ chapters }: {
  chapters: { id: string; title: string; panel: ReactNode }[];
}) {
  const { mastered } = useMiniCourseProgress();
  const [selected, setSelected] = useState(chapters[0].id);
  const trail = useRef<HTMLElement>(null);

  useEffect(() => {
    function syncChapter() {
      const id = window.location.hash.slice(1);
      const chapter = chapters.find((item) => item.id === id);
      stopAudioPlaybackGroup("mini-course");
      setSelected(chapter?.id ?? chapters[0].id);
    }
    syncChapter();
    window.addEventListener("hashchange", syncChapter);
    return () => window.removeEventListener("hashchange", syncChapter);
  }, [chapters]);

  useEffect(() => {
    const nav = trail.current;
    const button = nav?.querySelector<HTMLButtonElement>('[aria-current="step"]');
    if (nav && button && nav.scrollWidth > nav.clientWidth) {
      nav.scrollLeft += button.getBoundingClientRect().left - nav.getBoundingClientRect().left;
    }
    if (window.location.hash === `#${selected}`) {
      document.getElementById(`${selected}-heading`)?.focus({ preventScroll: true });
      document.getElementById(selected)?.scrollIntoView({ block: "start" });
    }

  }, [selected]);

  return (
    <>
      <nav ref={trail} className="learn-trail" aria-label="Mini-course chapters">
        {chapters.map(({ id, title }, index) => (
          <button
            key={id}
            type="button"
            aria-current={id === selected ? "step" : undefined}
            aria-controls={id}
            aria-label={mastered.has(id) ? `${title}, mastered` : title}
            onClick={() => { if (id !== selected) window.location.hash = id; }}
          >
            <span aria-hidden="true">{mastered.has(id) ? "✓" : index + 1}</span>
            <span className="learn-trail-label">{title}</span>
          </button>
        ))}
      </nav>
      {chapters.map(({ id, panel }) => (
        <div key={id} hidden={id !== selected}>
          {panel}
        </div>
      ))}
    </>
  );
}
