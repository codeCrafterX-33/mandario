import type { ChineseLesson, CourseTrack } from "./chinese-course-types";

/** Data the shelf needs to render a cover, progress stamps and the preview dialog. */
export function summarizeCourseLesson(lesson: ChineseLesson) {
  const { slug, number, unitNumber, title, chinese, pinyin, color, minutes, subtitle, goals } = lesson;
  return {
    slug, number, unitNumber, title, chinese, pinyin, color, minutes, subtitle, goals,
    steps: lesson.steps.map(({ id }) => ({ id })),
    wordCount: lesson.words.length,
    questionCount: lesson.questions.length,
  };
}

export type CourseLessonPreview = ReturnType<typeof summarizeCourseLesson>;
export type CourseRoadmapLesson = Pick<CourseLessonPreview, "slug" | "number" | "title" | "steps">;

export function summarizeCourseTrack(track: CourseTrack) {
  const { id, badge, title, chineseTitle, subtitle, lessons, units } = track;
  return {
    id, badge, title, chineseTitle, subtitle,
    unitCount: units.length,
    readyLessons: lessons.length,
    totalLessons: units.reduce((count, unit) => count + unit.lessons.length, 0),
  };
}

export type CourseTrackPreview = ReturnType<typeof summarizeCourseTrack>;
