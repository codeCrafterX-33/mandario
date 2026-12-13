import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { bundledCourseCatalog } from "@/lib/published-course-catalog";
import { mobileRoadmap } from "@/lib/mobile-course-roadmap";
import { isDatabaseConfigured } from "@/lib/env-flags";
import {
  getOptionalMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const userId = await getOptionalMobileUserId();
    const dbEnabled = isDatabaseConfigured();

    let progress: Record<string, string[]> = {};
    let savedWords: Array<{ hanzi: string; pinyin: string; meaning: string }> =
      [];

    if (userId && dbEnabled) {
      const [rows, saved] = await Promise.all([
        prismadb.courseLessonProgress.findMany({
          where: { userId },
          select: { lessonSlug: true, completedSteps: true },
        }),
        prismadb.savedCourseWord.findMany({
          where: { userId },
          orderBy: { createdAt: "desc" },
          select: { hanzi: true, pinyin: true, meaning: true },
        }),
      ]);
      progress = Object.fromEntries(
        rows.map((r) => [r.lessonSlug, r.completedSteps]),
      );
      savedWords = saved;
    }

    const { trackList } = await getPublishedCourseCatalog();
    const tracks = trackList.map((track) => ({
      id: track.id,
      badge: track.badge,
      title: track.title,
      chineseTitle: track.chineseTitle,
      subtitle: track.subtitle,
      lessonCount: track.lessons.length,
      // Native ships a compact copy for the original editions. A published
      // change or withdrawal must take priority over that bundled metadata.
      ...(track !== bundledCourseCatalog.tracks[track.id] && { roadmap: mobileRoadmap(track) }),
      totalLessons: track.units.reduce((count, unit) => count + unit.lessons.length, 0),
      units: track.units.map((u) => ({
        number: u.number,
        title: u.title,
        subtitle: u.subtitle,
        phase: u.phase,
        color: u.color,
      })),
      lessons: track.lessons.map((lesson) => ({
        slug: lesson.slug,
        number: lesson.number,
        unitNumber: lesson.unitNumber,
        title: lesson.title,
        chinese: lesson.chinese,
        pinyin: lesson.pinyin,
        subtitle: lesson.subtitle,
        minutes: lesson.minutes,
        color: lesson.color,
        wordCount: lesson.words.length,
        stepCount: lesson.steps.length,
      })),
    }));

    return mobileJson({
      tracks,
      progress,
      savedWords,
      previewMode: !userId || !dbEnabled,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load courses.");
  }
}
