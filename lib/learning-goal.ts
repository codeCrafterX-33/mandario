import { courseTracks, type CourseTrackId } from './chinese-course';

export function parseLearningGoal(track: unknown, date: unknown) {
  if (typeof track !== 'string' || !Object.hasOwn(courseTracks, track)) {
    throw new Error('Choose an available course.');
  }
  if (typeof date !== 'string') throw new Error('Choose a valid target date.');
  if (date === '') return { trackId: track as CourseTrackId, targetDate: null };
  const targetDate = new Date(date + 'T00:00:00.000Z');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(targetDate.getTime()) ||
      targetDate.toISOString().slice(0, 10) !== date) {
    throw new Error('Choose a valid target date.');
  }
  return { trackId: track as CourseTrackId, targetDate };
}
