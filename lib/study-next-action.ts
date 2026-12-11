import type { CourseResume } from './course-resume';

export type StudyAction = {
  title: string;
  detail: string;
  href: string;
  action: string;
};

type TimedAction = StudyAction & { updatedAt: Date };

export function chooseStudyAction({
  lesson, listening, vocabulary, firstLesson,
}: {
  lesson: { resume: CourseResume; updatedAt: Date } | null;
  listening: TimedAction | null;
  vocabulary: TimedAction | null;
  firstLesson: StudyAction;
}): StudyAction {
  const nextActivity = [listening, vocabulary].filter(action => action !== null)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0];

  if (nextActivity && (!lesson || nextActivity.updatedAt > lesson.updatedAt || lesson.resume.action !== 'Continue lesson')) {
    return nextActivity;
  }

  if (!lesson) return firstLesson;
  const { lessonTitle, trackTitle, lessonNumber, completed, total, href, action } = lesson.resume;
  return {
    title: lessonTitle,
    detail: `${trackTitle} · Lesson ${lessonNumber} · ${completed} of ${total} activities completed`,
    href,
    action,
  };
}
