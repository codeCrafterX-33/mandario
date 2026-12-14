import elementaryData from "@/content/course/elementary-1/unit-checkpoints.json";
import type { CourseTrackId } from "./chinese-course-types";
import {
  getHskCheckpointCategory, hskUnitCheckpoints, withResolvedAudio,
  type HskUnitCheckpoint, type RawCheckpointQuestion,
} from "./hsk-unit-checkpoints";

export const elementaryCategory = {
  slug: "elementary-comprehensive-i",
  name: "Elementary Comprehensive I",
  description: "Unit checkpoints for the 30-lesson Elementary Comprehensive I course.",
  hskLevel: null,
} as const;

type ElementaryUnitCheckpoint = Omit<HskUnitCheckpoint, "hskLevel" | "unitNumber" | "endLessonNumber"> & {
  trackId: "elementary-1";
  hskLevel: null;
  unitNumber: 1 | 2 | 3 | 4 | 5 | 6;
  endLessonNumber: 5 | 10 | 15 | 20 | 25 | 30;
};

type ElementarySource = Omit<ElementaryUnitCheckpoint, "hskLevel" | "questions"> & {
  questions: RawCheckpointQuestion[];
};
export const elementaryUnitCheckpoints: ElementaryUnitCheckpoint[] = (elementaryData as ElementarySource[]).map(cp => ({
  ...cp,
  hskLevel: null,
  questions: withResolvedAudio(cp.questions, cp.trackId),
}));
export type UnitCheckpoint = HskUnitCheckpoint | ElementaryUnitCheckpoint;
export const unitCheckpoints: UnitCheckpoint[] = [...hskUnitCheckpoints, ...elementaryUnitCheckpoints];

export function checkpointCategory(cp: UnitCheckpoint) {
  return cp.hskLevel === null ? elementaryCategory : getHskCheckpointCategory(cp.hskLevel);
}

export function checkpointTrack(cp: UnitCheckpoint): CourseTrackId {
  return cp.hskLevel === null ? cp.trackId : `hsk-${cp.hskLevel}`;
}

export function checkpointReviewHref(cp: UnitCheckpoint) {
  return `/learn?track=${checkpointTrack(cp)}&unit=${cp.unitNumber}#syllabus`;
}

export function findUnitCheckpointBySlug(slug: string) {
  return unitCheckpoints.find(cp => cp.slug === slug);
}

export function getUnitCheckpointForLesson(trackId: string | undefined, lessonNumber: number) {
  return unitCheckpoints.find(cp => checkpointTrack(cp) === trackId && cp.endLessonNumber === lessonNumber);
}
