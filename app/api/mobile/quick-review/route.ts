import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { getCourseVocabularyGlosses } from "@/lib/course-vocabulary";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";
import { quickReviewItems, quickReviewTracks, recentReviewLesson } from "@/lib/quick-review";
import {
  assertSameOrigin,
  readBoundedJson,
  RequestValidationError,
} from "@/lib/request-safety";
import { recordVocabularyProgressAtomic } from "@/lib/vocabulary-progress";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const userId = await requireMobileUserId();
    const now = new Date();
    const tracks = quickReviewTracks(new URL(request.url).searchParams.get("track"));
    const catalog = await getPublishedCourseCatalog(tracks?.length === 1 ? tracks[0] : undefined);
    const scopedLessons = catalog.lessons.filter(lesson => !tracks || tracks.includes(lesson.trackId ?? "elementary-1"));
    const [progressRows, dueRows] = await Promise.all([
      prismadb.courseLessonProgress.findMany({
        where: { userId, lessonSlug: { in: scopedLessons.map(lesson => lesson.slug) } },
        orderBy: [{ updatedAt: "desc" }, { lessonSlug: "asc" }],
        select: { lessonSlug: true, completedSteps: true },
      }),
      prismadb.vocabularyProgress.findMany({
        where: { userId, nextReviewAt: { lte: now }, vocabulary: {
          archivedAt: null, ...(tracks && { trackId: { in: tracks } }),
        } },
        orderBy: [{ nextReviewAt: "asc" }, { vocabularyId: "asc" }],
        take: 3,
        select: { nextReviewAt: true, vocabulary: {
          select: { id: true, hanzi: true, english: true, hskLevel: true, lessonSlug: true },
        } },
      }),
    ]);
    const glosses = getCourseVocabularyGlosses();
    const due = dueRows.flatMap(({ vocabulary, nextReviewAt }) => nextReviewAt ? [{
      ...vocabulary, english: glosses.get(vocabulary.id) ?? vocabulary.english, dueAt: nextReviewAt.toISOString(),
    }] : []);
    const lesson = recentReviewLesson(progressRows, catalog.findLesson) ??
      catalog.findLesson(due[0]?.lessonSlug ?? "") ?? catalog.tracks[tracks?.[0] ?? "elementary-1"].lessons[0];
    if (!lesson) {
      return mobileJson({ items: [], lessonSlug: null });
    }

    const day = Math.floor(now.getTime() / 86_400_000);
    const items = quickReviewItems(lesson, due, day);

    return mobileJson({
      lessonSlug: lesson.slug,
      lessonTitle: lesson.title,
      items,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load quick review.");
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireMobileUserId();
    const body = (await readBoundedJson(request)) as {
      id?: unknown;
      dueAt?: unknown;
      selected?: unknown;
    } | null;

    if (
      !body ||
      typeof body.id !== "string" ||
      body.id.length > 200 ||
      typeof body.selected !== "string" ||
      body.selected.length > 1000 ||
      typeof body.dueAt !== "string" ||
      body.dueAt.length > 30
    ) {
      throw new RequestValidationError("Invalid review payload.", 400);
    }

    const due = new Date(body.dueAt);
    if (!Number.isFinite(due.getTime()) || due > new Date()) {
      throw new RequestValidationError("Invalid due date.", 400);
    }

    const progress = await prismadb.vocabularyProgress.findUnique({
      where: { userId_vocabularyId: { userId, vocabularyId: body.id } },
      select: { vocabulary: { select: { english: true } } },
    });
    if (!progress) {
      throw new RequestValidationError("Vocabulary item not found.", 404);
    }

    const correct =
      body.selected ===
      (getCourseVocabularyGlosses().get(body.id) ?? progress.vocabulary.english);

    const saved = await prismadb.$transaction(async (tx) => {
      const claimed = await tx.vocabularyProgress.updateMany({
        where: { userId, vocabularyId: body.id as string, nextReviewAt: due, vocabulary: { archivedAt: null } },
        data: { nextReviewAt: null },
      });
      if (!claimed.count) return false;
      await recordVocabularyProgressAtomic(tx, {
        userId,
        vocabularyId: body.id as string,
        correct,
      });
      return true;
    });

    return mobileJson(saved ? { saved, correct } : { saved, reason: "stale" });
  } catch (error) {
    return mobileErrorResponse(error, "Could not save quick review answer.");
  }
}
