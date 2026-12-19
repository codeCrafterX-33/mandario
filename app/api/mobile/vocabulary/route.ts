import { courseTrackList } from "@/lib/chinese-course";
import {
  buildVocabularyPreviewEntries,
  getCourseLessonDecks,
  getCourseVocabularyGlosses,
  parseVocabularyQuery,
  resolveStoredVocabularyPlayback,
} from "@/lib/course-vocabulary";
import { hskTrackIds } from "@/lib/chinese-course-types";
import { selectVocabularyStudyDeck } from "@/lib/vocabulary-study-view";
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
    const savedOnly = url.searchParams.get("saved") === "1";
    const newOnly = url.searchParams.get("new") === "1";
    const history = !dueOnly && url.searchParams.get("history") === "1";
    const bankOnly = url.searchParams.get("bank") === "1";
    const { level, track, lesson } = parseVocabularyQuery(params);
    const activeTrack = track ?? (lesson ? "hsk-1" : undefined);

    const userId = await getOptionalMobileUserId();
    if (bankOnly) {
      const savedWords = userId ? await prismadb.savedCourseWord.findMany({
        where: { userId }, orderBy: { createdAt: "desc" },
        select: { hanzi: true, pinyin: true, meaning: true },
      }) : [];
      return mobileJson({ items: [], savedWords, decks: [], previewMode: !userId });
    }
    const dbEnabled = isDatabaseConfigured();

    const [dbItems, progressRows, savedWordRows] = dbEnabled
      ? await Promise.all([
          prismadb.vocabularyItem.findMany({
            where: {
              ...(history ? { progress: { some: { userId: userId ?? "" } } } : { archivedAt: null }),
              ...(activeTrack ? { trackId: activeTrack } : level ? { hskLevel: level } : {}),
              ...(lesson && { lessonNumber: lesson }),
            },
            orderBy: [
              { hskLevel: "asc" },
              { lessonNumber: "asc" },
              { orderIndex: "asc" },
              { createdAt: "asc" },
              { id: "asc" },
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
          userId && !history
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
          audioUrl: resolveStoredVocabularyPlayback(item),
          trackId: item.trackId,
          orderIndex: item.orderIndex,
          ...(history && { archived: !!item.archivedAt }),
          lessonNumber: item.lessonNumber,
          lessonSlug: item.lessonSlug,
          lessonTitle:
            item.trackId && item.lessonNumber
              ? lessonTitleLookup.get(`${item.trackId}:${item.lessonNumber}`) ??
                null
              : null,
          progress: progressMap.get(item.id) ?? null,
        }))
      : buildVocabularyPreviewEntries(activeTrack, lesson).map((item) => ({
          ...item,
          progress: progressMap.get(item.id) ?? null,
        }));

    const now = Date.now();
    const state = {
      mastery: Object.fromEntries(progressRows.map(p => [p.vocabularyId, p.masteryLevel])),
      dueIds: new Set(progressRows.filter(p => p.nextReviewAt && p.nextReviewAt.getTime() <= now).map(p => p.vocabularyId)),
      savedWords: new Set(savedWordRows.map(w => w.hanzi)),
    };
    // History is a ledger of lesson IDs (including retired words), not a
    // deduplicated deck. Never use its archived cards as fresh review prompts.
    const items = history
      ? rawItems.filter(item => item.progress && (activeTrack ? item.trackId === activeTrack : !level || item.hskLevel === level)
        && (!lesson || item.lessonNumber === lesson))
      : selectVocabularyStudyDeck(
          savedOnly ? rawItems.filter(item => state.savedWords.has(item.hanzi)) : rawItems,
          {
            selectedLevel: activeTrack ? "all" : level ?? "all",
            selectedTrack: activeTrack ?? "all",
            selectedLesson: lesson ?? "all",
            query: "",
          },
          dueOnly ? "due" : savedOnly ? "saved" : newOnly ? "new" : "all",
          state,
        );

    return mobileJson({
      items,
      savedWords: savedWordRows,
      decks: getCourseLessonDecks(activeTrack ?? hskTrackIds[(level ?? 1) - 1]),
      previewMode: !userId || !dbEnabled,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load vocabulary.");
  }
}
