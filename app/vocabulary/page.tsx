import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { courseTrackList, courseTracks, type CourseTrackId } from "@/lib/chinese-course";
import {
  buildCourseVocabularyEntries,
  getCourseLessonDecks,
  getCourseVocabularyGlosses,
  parseVocabularyQuery,
} from "@/lib/course-vocabulary";
import { VocabularyStudio, type VocabEntry } from "@/components/vocabulary/VocabularyStudio";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function VocabularyPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; track?: string; lesson?: string; due?: string }>;
}) {
  const params = await searchParams;
  const dueOnly = params.due === "1";
  const { level, track, lesson } = parseVocabularyQuery(params);
  const activeTrack = track ?? (lesson ? "hsk-1" : undefined);

  const queryParts = new URLSearchParams();
  if (dueOnly) queryParts.set("due", "1");
  if (level) queryParts.set("level", String(level));
  if (track) queryParts.set("track", track);
  if (lesson) queryParts.set("lesson", String(lesson));
  const queryString = queryParts.toString();
  const returnUrl = queryString ? `/vocabulary?${queryString}` : "/vocabulary";

  const clerkEnabled = isClerkConfigured();
  const userId = clerkEnabled ? await syncCurrentClerkUser() : null;
  if (clerkEnabled && !userId) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnUrl)}`);
  }
  if (userId && !(await canAccessLearningLibrary(userId))) {
    redirect("/profile");
  }

  const dbEnabled = isDatabaseConfigured();
  const [dbItems, progressRows, savedWords] = dbEnabled
    ? await Promise.all([
        prismadb.vocabularyItem.findMany({
          where: level && !activeTrack ? { hskLevel: level } : undefined,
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
              select: { vocabularyId: true, masteryLevel: true, nextReviewAt: true },
            })
          : Promise.resolve([]),
        userId
          ? prismadb.savedCourseWord.findMany({ where: { userId }, select: { hanzi: true } })
          : Promise.resolve([]),
      ])
    : [[], [], []];

  const lessonTitleLookup = new Map<string, string>();
  const courseGlosses = getCourseVocabularyGlosses();
  for (const course of courseTrackList) {
    for (const item of course.lessons) {
      lessonTitleLookup.set(`${course.id}:${item.number}`, item.title);
    }
  }

  const allItems: VocabEntry[] = dbEnabled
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
            ? lessonTitleLookup.get(`${item.trackId}:${item.lessonNumber}`) ?? null
            : null,
        orderIndex: item.orderIndex,
      }))
    : buildCourseVocabularyEntries();

  const now = Date.now();
  const reviewAtById = Object.fromEntries(progressRows.flatMap(row =>
    row.nextReviewAt ? [[row.vocabularyId, row.nextReviewAt.getTime()] as const] : [],
  ));

  const masteryById = Object.fromEntries(
    progressRows.map((row) => [row.vocabularyId, row.masteryLevel]),
  );

  const lessonDecks = Object.fromEntries(
    courseTrackList.map(course => [course.id, getCourseLessonDecks(course.id)]),
  ) as Record<CourseTrackId, ReturnType<typeof getCourseLessonDecks>>;

  const activeLessonDeck =
    activeTrack && lesson
      ? lessonDecks[activeTrack].find((d) => d.number === lesson)
      : undefined;

  const heading = activeLessonDeck
    ? `${activeTrack ? courseTracks[activeTrack].title : "Elementary I"} · Lesson ${activeLessonDeck.number} Flashcards`
    : level
      ? `HSK ${level} Flashcards & Recall`
      : "HSK 1–6 Flashcards & Recall";

  return (
    <main className="vocab-studio-page min-h-screen bg-paper px-5 py-9 sm:px-8 sm:py-12">
      <div className="mx-auto max-w-6xl">
        {activeLessonDeck ? (
          <Link
            className="mb-6 inline-block text-sm font-bold text-ink"
            href={`/learn/${activeLessonDeck.slug}`}
            prefetch={false}
          >
            ← Back to Lesson {activeLessonDeck.number}: {activeLessonDeck.title}
          </Link>
        ) : level ? (
          <Link
            className="mb-6 inline-block text-sm font-bold text-ink"
            href={`/hsk-exams/level-${level}`}
            prefetch={false}
          >
            ← HSK {level}
          </Link>
        ) : null}
        <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">
          Vocabulary Studio
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-ink sm:text-5xl">
          {heading}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
          Study Mandarin with audio, examples, and quick recall practice.
        </p>

        <VocabularyStudio
          fixedLevel={activeTrack ? undefined : level}
          initialLesson={lesson}
          initialTrack={activeTrack}
          key={`${dueOnly}:${level ?? "all"}:${activeTrack ?? "all"}:${lesson ?? "all"}`}
          initialMastery={masteryById}
          initialReviewAt={reviewAtById}
          initialReviewTime={now}
          initialStudyFilter={dueOnly ? "due" : "all"}
          savedHanzi={dbEnabled && userId ? savedWords.map(word => word.hanzi) : undefined}
          isSignedIn={Boolean(userId)}
          items={allItems}
          lessonDecks={lessonDecks}
        />
      </div>
    </main>
  );
}
