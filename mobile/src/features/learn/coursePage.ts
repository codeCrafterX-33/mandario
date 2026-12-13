import type { CourseRoadmapMetadata, CourseTrackSummary, MobileCoursesResponse } from "@/api/types";
// Regenerate/check from the repo root: node --import tsx scripts/generate-mobile-roadmaps.ts [--check]
import editions from "./courseRoadmaps.generated.json";

const bundled: Record<string, CourseRoadmapMetadata> = editions;

export function coursePage(track: CourseTrackSummary, saved: MobileCoursesResponse["progress"] = {}) {
  // Never create lessons from the bundle. The published list owns availability
  // and order; the compact metadata supplies missing web fields by exact slug.
  const edition = track.roadmap ?? bundled[track.id];
  const progress: Record<string, string[]> = {};
  let earned = 0;
  let total = 0;
  const lessons = track.lessons.map(lesson => {
    const fields = edition?.lessons[lesson.slug];
    const stamps = new Set(saved[lesson.slug] ?? []);
    const done = fields?.stepIds.length === lesson.stepCount
      ? fields.stepIds.filter(id => stamps.has(id))
      : [...stamps].slice(0, lesson.stepCount);
    progress[lesson.slug] = done;
    earned += done.length;
    total += lesson.stepCount;
    return {
      ...lesson, done: done.length, goals: fields?.goals, questionCount: fields?.questionCount,
      tags: fields?.grammarFocus ?? [],
    };
  });
  const sameEdition = edition && Object.keys(edition.lessons).length === lessons.length &&
    lessons.every(lesson => Object.prototype.hasOwnProperty.call(edition.lessons, lesson.slug));
  const byUnit = new Map<number, typeof lessons>();
  for (const lesson of lessons) {
    const group = byUnit.get(lesson.unitNumber) ?? [];
    group.push(lesson);
    byUnit.set(lesson.unitNumber, group);
  }
  const unitIds = new Set([...track.units.map(u => u.number), ...byUnit.keys()]);
  const units = [...unitIds].flatMap(number => {
    const group = byUnit.get(number);
    if (!group?.length) return [];
    const unit = track.units.find(u => u.number === number);
    return [{
      number, title: unit?.title ?? `Unit ${number}`, phase: unit?.phase ?? "", subtitle: unit?.subtitle,
      color: unit?.color ?? group[0].color, lessons: group,
      first: group[0].number, last: group[group.length - 1].number,
      milestone: sameEdition ? edition.milestones[String(number)] : undefined,
    }];
  });
  // Elementary groups two units per named phase. HSK filters each unit.
  const elementary = track.id === "elementary-1";
  const groups = new Map<number, typeof units>();
  for (const unit of units) {
    const phase = /^Phase (\d+)/.exec(unit.phase)?.[1];
    const key = elementary && phase ? Number(phase) : unit.number;
    const group = groups.get(key) ?? [];
    group.push(unit);
    groups.set(key, group);
  }
  const filters = [
    ...[...groups].map(([key, group]) => ({
      key, units: group,
      label: `${elementary ? "Phase" : "Unit"} ${key} · L${group[0].first}–${group[group.length - 1].last}`,
    })),
    { key: 0, units, label: `All ${lessons.length} Lessons` },
  ];
  return {
    progress, earned, total, lessons, filters, elementary,
    eyebrow: sameEdition ? edition.syllabusEyebrow : `${lessons.length}-LESSON SYLLABUS`,
    heading: sameEdition ? edition.syllabusHeading : "Table of Contents",
    note: sameEdition ? { title: edition.noteTitle, body: edition.noteBody, coverage: edition.coverage }
      : { title: track.title, body: track.subtitle, coverage: undefined },
  };
}

export type CoursePage = ReturnType<typeof coursePage>;
