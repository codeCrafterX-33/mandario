import { chineseWithoutTranslationCourse } from "../../../../lib/mini-course-catalog";
import { MiniCourseScreen } from "@/features/learn/MiniCourseScreen";
import { withLearningAccess } from "@/auth/withLearningAccess";

export default withLearningAccess(function CourseScreen() {
  return <MiniCourseScreen course={chineseWithoutTranslationCourse} />;
});
