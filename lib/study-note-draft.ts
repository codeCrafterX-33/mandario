export type StudyNote = { id: string; title: string; content: string; lessonSlug: string | null; revision: number };
export type StudyNoteDraft = { id: string; title: string; content: string; lesson: string; editing: StudyNote | null };

export function studyNoteDraftKey(userId: string | null, noteId: string | null, lesson: string) {
  return userId ? `mandario:note-draft:v1:${JSON.stringify([userId, noteId, noteId ? "" : lesson])}` : null;
}

export function readStudyNoteDraft(raw: string | null, noteId: string | null): StudyNoteDraft | null {
  try {
    const value = JSON.parse(raw ?? "null");
    const text = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
    if (!value || !text(value.id, 80) || !text(value.title, 120) || !text(value.content, 10000) || !text(value.lesson, 191)) return null;
    const editing = value.editing;
    if (noteId ? !editing || editing.id !== noteId : editing !== null) return null;
    if (editing && (!text(editing.title, 120) || !text(editing.content, 10000) ||
      !(editing.lessonSlug === null || text(editing.lessonSlug, 191)) ||
      !Number.isSafeInteger(editing.revision) || editing.revision < 0)) return null;
    return { id: value.id, title: value.title, content: value.content, lesson: value.lesson, editing };
  } catch { return null; }
}

export function studyNoteDraftConflicts(editing: StudyNote | null, latest: StudyNote | null) {
  return !!editing && (!latest || editing.id !== latest.id || editing.revision !== latest.revision);
}
