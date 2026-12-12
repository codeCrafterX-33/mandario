import { compareLessonPlacement, type ChineseLesson } from './chinese-course-types';
import { completedLessonSteps, type CourseProgress } from './chinese-course-progress';

export type CourseResume = {
  lastLessonSlug: string; trackId: string; trackTitle: string;
  lessonSlug: string; lessonTitle: string; lessonNumber: number; completed: number; total: number;
  href: string; action: string;
};

export function findCourseResume(rows: Array<{ lessonSlug: string; completedSteps: string[]; updatedAt: Date | string }>,
  lessons: ChineseLesson[], tracks: Array<{ id: string; title: string }>, allowedTracks?: string[]): CourseResume | null {
  const progress: CourseProgress = Object.fromEntries(rows.map(r => [r.lessonSlug, r.completedSteps]));
  const recent = [...rows].sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  for (const row of recent) {
    const last = lessons.find(l => l.slug === row.lessonSlug);
    if (!last || (row.completedSteps.length > 0 && !completedLessonSteps(last, progress).length)) continue;
    const trackId = last.trackId ?? 'elementary-1';
    if (allowedTracks && !allowedTracks.includes(trackId)) continue;
    const trackLessons = lessons.filter(l => (l.trackId ?? 'elementary-1') === trackId).sort(compareLessonPlacement);
    const lastDone = completedLessonSteps(last, progress).length === last.steps.length;
    const target = lastDone ? trackLessons.find(l => compareLessonPlacement(l,last) > 0 && completedLessonSteps(l, progress).length < l.steps.length) ?? last : last;
    const done = completedLessonSteps(target, progress);
    const nextStep = target.steps.find(s => !done.includes(s.id));
    return { lastLessonSlug: last.slug, trackId, trackTitle: tracks.find(t => t.id === trackId)?.title ?? trackId,
      lessonSlug: target.slug, lessonTitle: target.title, lessonNumber: target.number, completed: done.length, total: target.steps.length,
      href: `/learn/${target.slug}${nextStep ? `?activity=${encodeURIComponent(nextStep.id)}` : ''}`,
      action: !nextStep ? 'Review lesson' : target !== last ? 'Start next lesson' : 'Continue lesson' };
  }
  return null;
}
