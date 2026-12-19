import { chineseWithoutTranslationCourse as course } from "@/lib/mini-course-catalog";
import { MiniCourseLesson } from "../_shared/MiniCourseLesson";

export const metadata = {
  title: `${course.title} · Learn Chinese`,
  description: course.description,
};

export default function Page() {
  return <MiniCourseLesson course={course} />;
}
