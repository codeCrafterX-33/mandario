import { findChineseLesson } from "./chinese-course";

export function parsePersonalNote(value: unknown, hasLesson: (slug: string) => boolean = slug => !!findChineseLesson(slug)) {
  if (!value || typeof value !== "object") throw new Error("Enter a title and note.");
  const body = value as Record<string, unknown>;
  if (typeof body.id !== "string" || !/^[a-zA-Z0-9-]{1,80}$/.test(body.id)) throw new Error("Invalid note.");
  if (typeof body.title !== "string" || !body.title.trim() || body.title.trim().length > 120) throw new Error("Use a title of 1–120 characters.");
  if (typeof body.content !== "string" || !body.content.trim() || body.content.trim().length > 10000) throw new Error("Use a note of 1–10,000 characters.");
  const lessonSlug = body.lessonSlug === "" || body.lessonSlug == null ? null : body.lessonSlug;
  if (lessonSlug !== null && (typeof lessonSlug !== "string" || !hasLesson(lessonSlug))) throw new Error("Choose an available lesson.");
  return { id: body.id, title: body.title.trim(), content: body.content.trim(), lessonSlug: lessonSlug as string | null };
}

export function noteRevision(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0) throw new Error("Invalid note revision.");
  return value as number;
}
