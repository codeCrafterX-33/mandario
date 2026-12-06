import { allCourseLessons, courseTrackList } from './chinese-course';
import { completedLessonSteps, type CourseProgress } from './chinese-course-progress';

type SavedLessonProgress = { lessonSlug: string; completedSteps: string[] };

export function summarizeCourseLearningProgress(rows: SavedLessonProgress[]) {
  const saved: CourseProgress = Object.fromEntries(
    rows.map(row => [row.lessonSlug, row.completedSteps]),
  );

  const tracks = courseTrackList.map(track => {
    const lessons = allCourseLessons.filter(lesson =>
      (lesson.trackId ?? 'elementary-1') === track.id,
    );
    const lessonProgress = lessons.map(lesson => {
      const completedSteps = completedLessonSteps(lesson, saved).length;
      return {
        lesson,
        completedSteps,
        complete: lesson.steps.length > 0 && completedSteps === lesson.steps.length,
      };
    });
    const resume = lessonProgress.find(item => !item.complete && item.completedSteps > 0)
      ?? lessonProgress.find(item => !item.complete);

    return {
      id: track.id,
      title: track.title,
      completedLessons: lessonProgress.filter(item => item.complete).length,
      totalLessons: lessons.length,
      completedSteps: lessonProgress.reduce((sum, item) => sum + item.completedSteps, 0),
      totalSteps: lessons.reduce((sum, lesson) => sum + lesson.steps.length, 0),
      resumeLesson: resume ? { slug: resume.lesson.slug, title: resume.lesson.title } : null,
      inProgress: Boolean(resume && resume.completedSteps > 0),
    };
  });

  return {
    tracks,
    completedLessons: tracks.reduce((sum, track) => sum + track.completedLessons, 0),
    totalLessons: tracks.reduce((sum, track) => sum + track.totalLessons, 0),
    completedSteps: tracks.reduce((sum, track) => sum + track.completedSteps, 0),
    totalSteps: tracks.reduce((sum, track) => sum + track.totalSteps, 0),
  };
}
