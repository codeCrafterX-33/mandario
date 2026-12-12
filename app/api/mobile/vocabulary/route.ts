import { courseTrackList } from "@/lib/chinese-course";
import {
  buildCourseVocabularyEntries,
  filterVocabularyEntries,
  getCourseLessonDecks,
  getCourseVocabularyGlosses,
  parseVocabularyQuery,
} from "@/lib/course-vocabulary";
import { isDatabaseConfigured } from "@/lib/env-flags";
import {
  getOptionalMobileUserId,
  mobileErrorResponse,
  mobileJson,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const params = {
      level: url.searchParams.get("level") ?? undefined,
      track: url.searchParams.get("track") ?? undefined,
      lesson: url.searchParams.get("lesson") ?? undefined,
      due: url.searchParams.get("due") ?? undefined,
    };
    const dueOnly = params.due === "1";
    const { level, track, lesson } = parseVocabularyQuery(params);
    const activeTrack = track ?? (lesson ? "hsk-1" : undefined);

    const userId = await getOptionalMobileUserId();
    const dbEnabled = isDatabaseConfigured();

    const [dbItems, progressRows, savedWordRows] = dbEnabled
      ? await Promise.all([
          prismadb.vocabularyItem.findMany({
            where: { archivedAt: null, ...(level && !activeTrack && { hskLevel: level }) },
            orderBy: [
              { hskLevel: "asc" },
              { lessonNumber: "asc" },
              { orderIndex: "asc" },
              { createdAt: "asc" },
            ],
          }),
          userId
            ? prismadb.vocabularyProgress.findMany({
                where: { userId },
                select: {
                  vocabularyId: true,
                  masteryLevel: true,
                  correctCount: true,
                  incorrectCount: true,
                  nextReviewAt: true,
                },
              })
            : Promise.resolve([]),
          userId
            ? prismadb.savedCourseWord.findMany({
                where: { userId },
                orderBy: { createdAt: "desc" },
                select: { hanzi: true, pinyin: true, meaning: true },
              })
            : Promise.resolve([]),
        ])
      : [[], [], []];

    const courseGlosses = getCourseVocabularyGlosses();
    const lessonTitleLookup = new Map<string, string>();
    for (const course of courseTrackList) {
      for (const item of course.lessons) {
        lessonTitleLookup.set(`${course.id}:${item.number}`, item.title);
      }
    }

    const progressMap = new Map(
      progressRows.map((p) => [
        p.vocabularyId,
        {
          masteryLevel: p.masteryLevel,
          correctCount: p.correctCount,
          incorrectCount: p.incorrectCount,
          nextReviewAt: p.nextReviewAt ? p.nextReviewAt.toISOString() : null,
        },
      ]),
    );

    const rawItems = dbEnabled
      ? dbItems.map((item) => ({
          id: item.id,
          hskLevel: item.hskLevel,
          hanzi: item.hanzi,
          pinyin: item.pinyin,
          english: courseGlosses.get(item.id) ?? item.english,
          partOfSpeech: item.partOfSpeech,
          exampleHanzi: item.exampleHanzi,
          examplePinyin: item.examplePinyin,
          exampleEnglish: item.exampleEnglish,
          audioUrl: item.audioUrl,
          trackId: item.trackId,
          lessonNumber: item.lessonNumber,
          lessonSlug: item.lessonSlug,
          lessonTitle:
            item.trackId && item.lessonNumber
              ? lessonTitleLookup.get(`${item.trackId}:${item.lessonNumber}`) ??
                null
              : null,
          progress: progressMap.get(item.id) ?? null,
        }))
      : buildCourseVocabularyEntries().map((item) => ({
          ...item,
          progress: progressMap.get(item.id) ?? null,
        }));

    const now = Date.now();
    const scopedItems = rawItems.filter((item) => {
      if (level && item.hskLevel !== level) return false;
      if (activeTrack && item.trackId !== activeTrack) return false;
      if (lesson && item.lessonNumber !== lesson) return false;
      if (dueOnly) {
        const nextReview = item.progress?.nextReviewAt
          ? Date.parse(item.progress.nextReviewAt)
          : null;
        if (nextReview === null || nextReview > now) return false;
      }
      return true;
    });

    const items = level && !activeTrack && !dueOnly
      ? filterVocabularyEntries(scopedItems, { selectedLevel: level, selectedTrack: "all", selectedLesson: "all", query: "" })
      : scopedItems.filter(item => !level || activeTrack || item.trackId !== "elementary-1");

    return mobileJson({
      items,
      savedWords: savedWordRows,
      decks: getCourseLessonDecks(activeTrack ?? "hsk-1"),
      previewMode: !userId || !dbEnabled,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load vocabulary.");
  }
}
