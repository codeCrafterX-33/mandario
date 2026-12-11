import type { LessonEditorDetail, LessonEditorSummary } from "@/lib/course-lesson-editor-contract";

export class LessonApiError extends Error {
  constructor(message: string, readonly status: number, readonly issues: string[] = []) { super(message); }
}
async function request<T>(query: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/admin/course-lessons${query}`, { ...init, cache: "no-store", credentials: "same-origin" });
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) {
    const msg = typeof data?.error === "string" ? data.error
      : res.status === 401 || res.status === 403 ? "Your admin session is no longer available."
        : "The lesson service didn’t return a usable response.";
    throw new LessonApiError(msg, res.status, Array.isArray(data?.issues) ? data.issues.filter((x: unknown) => typeof x === "string") : []);
  }
  return data as T;
}
export const lessonIndex = (signal?: AbortSignal) => request<{ lessons: LessonEditorSummary[] }>("", { signal });
export const lessonDetail = (slug: string, version?: number, signal?: AbortSignal) => {
  const params = new URLSearchParams({ slug });
  if (version !== undefined) params.set("version", String(version));
  return request<LessonEditorDetail>(`?${params}`, { signal });
};
export function writeLesson(payload:
  | { action: "save"; slug: string; expectedVersion: number; lesson: Record<string, unknown> }
  | { action: "publish" | "restore" | "withdraw"; slug: string; expectedVersion: number; version: number }, account:string) {
  return request<LessonEditorDetail>("", { method: "POST", headers: { "Content-Type": "application/json", "X-Mandario-Editor-Account": account }, body: JSON.stringify(payload) });
}
export const errorText = (error: unknown) => error instanceof Error ? error.message : "Couldn’t reach the lesson service. Please retry.";
export const editorUrl = (slug: string) => `/admin/lessons/edit/${encodeURIComponent(slug)}`;
export const previewUrl = (slug: string, version?: number) => `/admin/lessons/preview/${encodeURIComponent(slug)}${version === undefined ? "" : `?version=${version}`}`;
