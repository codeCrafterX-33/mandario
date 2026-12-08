"use client";

import { useRouter } from "next/navigation";
import { SelectField } from "@/components/ui/SelectField";
import type { CourseLessonDeck } from "@/lib/course-vocabulary";
import "./vocab-deck.css";

export function VocabularyProgressFilters({ level, track, lesson, view, decks }: {
  level?: number; track?: string; lesson?: number; view: string;
  decks: Record<string, CourseLessonDeck[]>;
}) {
  const router = useRouter();
  const displayedLevel = track === "elementary-1" ? track : track?.startsWith("hsk-") ? track.slice(4) : String(level ?? "all");
  function navigate(nextLevel?: string, nextTrack?: string, nextLesson?: string) {
    const query = new URLSearchParams();
    if (view !== "practised") query.set("view", view);
    if (nextLevel && nextLevel !== "all") query.set("level", nextLevel);
    if (nextTrack && nextTrack !== "all") query.set("track", nextTrack);
    if (nextLesson && nextLesson !== "all") query.set("lesson", nextLesson);
    router.push(`/vocabulary/progress${query.size ? `?${query}` : ""}`, { scroll: false });
  }
  return (
    <div className="vocab-studio-filters mt-6 border-t border-zinc-200/70 pt-3">
      <SelectField label="Level" name="level" value={displayedLevel}
        options={[{ value: "all", label: "All levels" }, ...[1, 2, 3, 4, 5, 6].map(value => ({ value: String(value), label: `HSK ${value}` })), ...(track === "elementary-1" ? [{ value: track, label: "Elementary I" }] : [])]}
        onValueChange={value => { if (value !== displayedLevel) navigate(value); }} />
      <SelectField label="Lesson deck" name="deck" value={track ?? "all"}
        options={[{ value: "all", label: "All decks" }, ...Object.keys(decks).map(value => ({ value, label: value === "elementary-1" ? "Elementary I lessons" : `HSK ${value.slice(4)} lessons` }))]}
        onValueChange={value => navigate(undefined, value)} />
      {track && decks[track]?.length > 0 && <SelectField label="Lesson" name="lesson" value={String(lesson ?? "all")}
        options={[{ value: "all", label: "All lessons" }, ...decks[track].map(deck => ({ value: String(deck.number), label: `${deck.number}. ${deck.title}` }))]}
        onValueChange={value => navigate(undefined, track, value)} />}
    </div>
  );
}
