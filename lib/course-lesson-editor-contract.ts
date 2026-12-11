import type { ChineseLesson, CourseTrackId } from "./chinese-course-types";

export type LessonEditorRevisionKind = "baseline" | "draft" | "publish" | "restore" | "withdraw";
export type LessonEditorHistoryEntry = {
  version: number;
  kind: LessonEditorRevisionKind;
  sourceVersion: number | null;
  createdAt: string;
};
export type LessonEditorSummary = {
  slug: string;
  title: string;
  trackId: CourseTrackId;
  lessonNumber: number;
  unitNumber: number;
  latestVersion: number;
  publishedVersion: number | null;
  hasLive: boolean;
  hasDraft: boolean;
};
export type LessonEditorDetail = {
  slug: string;
  latestVersion: number;
  publishedVersion: number | null;
  selectedVersion: number;
  canWithdraw: boolean;
  placementLocked: boolean;
  hasLive: boolean;
  lesson: ChineseLesson | null;
  history: LessonEditorHistoryEntry[];
};
export type LessonEditorAction =
  | { action: "save"; slug: string; expectedVersion: number; lesson: unknown }
  | { action: "publish" | "restore" | "withdraw"; slug: string; expectedVersion: number; version: number };

export class LessonEditorError extends Error {
  constructor(public status: number, message: string, public issues?: string[]) { super(message); }
}

export function isEditorSlug(value: unknown): value is string {
  return typeof value === "string" && value.length <= 96 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);
}
export function isEditorVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value < 2_147_483_647;
}
export function parseLessonEditorAction(value: unknown): LessonEditorAction {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new LessonEditorError(400, "Invalid editor command.");
  const obj = value as Record<string, unknown>;
  const { action, slug, expectedVersion, version } = obj;
  if (!isEditorSlug(slug) || !isEditorVersion(expectedVersion)) throw new LessonEditorError(400, "A valid lesson slug and expected version are required.");
  const allowed = new Set(["action", "slug", "expectedVersion", action === "save" ? "lesson" : "version"]);
  if (Object.keys(obj).some(key => !allowed.has(key))) throw new LessonEditorError(400, "The editor command has unexpected fields.");
  if (action === "save" && "lesson" in obj) return { action, slug, expectedVersion, lesson: obj.lesson };
  if ((action === "publish" || action === "restore" || action === "withdraw") && isEditorVersion(version) && (action === "restore" || version > 0)) return { action, slug, expectedVersion, version };
  throw new LessonEditorError(400, "Choose a saved lesson revision and a valid editor action.");
}
