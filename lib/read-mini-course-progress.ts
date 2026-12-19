import { getLearningProgressUserId } from "@/lib/clerk-user-sync";
import { miniCourseProgressSlug } from "@/lib/mini-course-catalog";
import { prismadb } from "@/lib/prismadb";

export async function readMiniCourseProgress(courseId: string) {
  try {
    const userId = await getLearningProgressUserId();
    if (!userId) return null;
    const row = await prismadb.courseLessonProgress.findUnique({
      where: { userId_lessonSlug: { userId, lessonSlug: miniCourseProgressSlug(courseId) } },
      select: { completedSteps: true },
    });
    return { userId, chapters: row?.completedSteps ?? [] };
  } catch {
    return null;
  }
}
