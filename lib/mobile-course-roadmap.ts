import type { CourseTrack } from "./chinese-course-types";
import hsk5 from "../content/course/hsk-5/official-vocabulary.json";
import hsk6 from "../content/course/hsk-6/official-vocabulary.json";

// Only the supplementary public fields the older mobile catalog omits.
// Titles, availability, unit order and learner progress stay server-owned.
export function mobileRoadmap(track: CourseTrack) {
  const { id, units, lessons, syllabusEyebrow, syllabusHeading, noteTitle, noteBody } = track;
  const tags = new Map(units.flatMap(unit => unit.lessons.map(row => [row.slug, row.grammarFocus] as const)));
  const targets = id === "hsk-5" ? hsk5 : id === "hsk-6" ? hsk6 : null;
  let coverage: string | undefined;
  if (targets) {
    const taught = new Set(lessons.flatMap(lesson => lesson.words.map(word => word.hanzi)));
    const covered = targets.filter(word => taught.has(word)).length;
    coverage = `Lesson cards cover ${covered.toLocaleString("en-US")} of ${targets.length.toLocaleString("en-US")} target words introduced at this level.`;
  }
  return {
    syllabusEyebrow, syllabusHeading, noteTitle, noteBody, ...(coverage && { coverage }),
    milestones: Object.fromEntries(units.filter(unit => unit.milestone).map(unit => [unit.number, unit.milestone!])),
    lessons: Object.fromEntries(lessons.map(lesson => [lesson.slug, {
      grammarFocus: tags.get(lesson.slug) ?? [],
      stepIds: lesson.steps.map(step => step.id),
      goals: lesson.goals,
      questionCount: lesson.questions.length,
    }])),
  };
}
