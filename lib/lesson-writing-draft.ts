import type { LessonWritingTask } from './chinese-course-types';

export type WritingSession =
  | { phase: 'read' | 'write'; deadlineMs?: number }
  | { phase: 'review' };
export type WritingDraft = { text: string; session: WritingSession | null };

export function writingDraftKey(userId: string | null, lessonSlug: string, activityId: string) {
  return JSON.stringify(['mandario:lesson-writing:v1', userId, lessonSlug, activityId]);
}

export function activeWritingKey(userId: string | null, lessonSlug: string) {
  return JSON.stringify(['mandario:active-lesson-writing:v1', userId, lessonSlug]);
}

// Restore elapsed phases from their original end, never from the time the tab reopened.
export function readWritingDraft(raw: string | null, limits: LessonWritingTask['timeLimits'], now=Date.now()): WritingDraft {
  const empty: WritingDraft = { text: '', session: null };
  if (!raw) return empty;
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value.text !== 'string' || value.text.length > 5000) return empty;
    const text = value.text;
    const phase = value.session?.phase;
    if (phase === 'review') return { text, session: { phase } };
    if (phase !== 'read' && phase !== 'write') return { text, session: null };
    const end = value.session.deadlineMs;
    if (end === undefined) return { text, session: { phase } }; // Untimed exercise or an explicit revision.
    if (!Number.isSafeInteger(end) || end <= 0) return { text, session: null };
    if (end > now) return { text, session: { phase, deadlineMs: end } };
    if (phase === 'read' && limits) {
      const deadlineMs = end + limits.writingSeconds * 1000;
      if (deadlineMs > now) return { text, session: { phase: 'write', deadlineMs } };
    }
    return { text, session: { phase: 'review' } };
  } catch { return empty; }
}
