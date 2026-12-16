"use client";

import Link from "next/link";
import { drillHref, drillParams, lessonReturnHref, type LessonCharacterDrills } from "@/lib/character-drill";

export function CharacterDrillLink({slug, drills, word}: {
  slug: string; drills?: LessonCharacterDrills; word?: string;
}) {
  const exercise = word ? drills?.words[word] : drills?.set;
  if (!exercise) return null;
  const params = drillParams(slug, exercise, word);
  const source = lessonReturnHref({ params, activity: exercise.activity, word });
  return <Link href={drillHref(params)} prefetch={false}
    className="learn-completion-link learn-drill-link"
    onNavigate={() => {
      // The lesson's activity switcher is local. Keep browser Back as precise
      // as the drill's explicit return link, without adding a history entry.
      window.history.replaceState(window.history.state, "", source);
    }}>
    {word ? <>Write <span lang="zh-CN">{word}</span></> : "Practise this lesson’s characters"}
    <span aria-hidden="true"> →</span>
  </Link>;
}
