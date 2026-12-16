import { getPublishedLessonAndNext } from "@/lib/published-course-reader";
import { publishedUnitCheckpoint } from "@/lib/published-unit-checkpoint";
import { characterLabLessonIds } from "@/lib/published-character-lab";
import { lessonCharacterDrills } from "@/lib/lesson-character-drills";
import {
  requireMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const userId = await requireMobileUserId();
    const { slug } = await params;
    const publication = await getPublishedLessonAndNext(slug);
    const lesson = publication?.lesson;
    if (!lesson) {
      return mobileJson({ error: "Lesson not found." }, 404);
    }

    const [row, saved, unitCheckpoint] = await Promise.all([
      prismadb.courseLessonProgress.findUnique({
        where: { userId_lessonSlug: { userId, lessonSlug: lesson.slug } },
        select: { completedSteps: true },
      }),
      prismadb.savedCourseWord.findMany({
        where: { userId },
        orderBy: { createdAt: "desc" },
        select: { hanzi: true, pinyin: true, meaning: true },
      }),
      publishedUnitCheckpoint(lesson.trackId, lesson.number),
    ]);

    return mobileJson({
      lesson,
      vocabularyDeckReady: publication.vocabularyDeckReady,
      hasCharacterLabSet: characterLabLessonIds(lesson, publication.isPublished).length > 0,
      characterDrills: lessonCharacterDrills(lesson),
      unitCheckpoint,
      nextLessonSlug: publication.nextLesson?.slug ?? null,
      completedSteps: row?.completedSteps ?? [],
      savedWords: saved,
      previewMode: false,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load lesson.");
  }
}
