import chineseNumbers from "@/content/course/mini-courses/chinese-numbers.json";

type MasteryChapter = {
  id: string;
  questions: readonly { answer: string }[];
};

export const miniCourses: readonly {
  id: string;
  title: string;
  description: string;
  chapters: readonly MasteryChapter[];
}[] = [{
  id: "chinese-numbers",
  title: "Chinese Numbers",
  description: "Count from zero into the thousands and practise with everyday Mandarin audio.",
  chapters: chineseNumbers,
}];

export function findMiniCourse(courseId: string) {
  return miniCourses.find(({ id }) => id === courseId)?.chapters;
}

export function miniCourseProgressSlug(courseId: string) {
  return `mini-courses/${courseId}`;
}
