import Link from "next/link";
import { vocabularyDeckHref, vocabularyDeckWhere } from "@/lib/vocabulary-deck-scope";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { courseTrackList, courseTracks } from "@/lib/chinese-course";
import {
  buildVocabularyPreviewEntries,
  getCourseLessonDecks,
  getCourseVocabularyGlosses,
  parseVocabularyQuery,
  resolveStoredVocabularyPlayback,
} from "@/lib/course-vocabulary";
import { VocabularyStudio, type VocabEntry } from "@/components/vocabulary/VocabularyStudio";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function VocabularyPage({
  searchParams,
}: {
  searchParams: Promise<{ level?: string; track?: string; lesson?: string; due?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const dueOnly = params.due === "1";
  const { level, track, lesson } = parseVocabularyQuery(params);
  const activeTrack = track ?? (lesson ? "hsk-1" : undefined);

  const now = new Date();
  const savedOnly = params.saved === "1";
  const scope = {track:activeTrack, level, lesson, due:dueOnly, saved:savedOnly};
  const returnUrl = vocabularyDeckHref(scope);

  const clerkEnabled = isClerkConfigured();
  const userId = clerkEnabled ? await syncCurrentClerkUser() : null;
  if (clerkEnabled && !userId) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(returnUrl)}`);
  }
  if (userId && !(await canAccessLearningLibrary(userId))) {
    redirect("/profile");
  }

  const dbEnabled = isDatabaseConfigured();
  const savedScope = dbEnabled && userId && savedOnly
    ? await prismadb.savedCourseWord.findMany({where:{userId},select:{hanzi:true}}) : [];
  const where = vocabularyDeckWhere(scope,userId,now,savedScope.map(w=>w.hanzi));
  const [dbItems, savedCount] = dbEnabled ? await Promise.all([
    prismadb.vocabularyItem.findMany({
      where, orderBy:[{hskLevel:"asc"},{lessonNumber:"asc"},{orderIndex:"asc"},{createdAt:"asc"},{id:"asc"}],
      include:{progress:userId ? {where:{userId},select:{masteryLevel:true,nextReviewAt:true}} : false},
    }),
    userId ? prismadb.savedCourseWord.count({where:{userId}}) : Promise.resolve(0),
  ]) : [[],0];
  // Send only saved-word membership for the selected cards, not the user's whole Word Bank.
  const savedWords = dbEnabled && userId && dbItems.length
    ? (savedOnly ? dbItems.map(w=>w.hanzi) : (await prismadb.savedCourseWord.findMany({
      where:{userId,hanzi:{in:[...new Set(dbItems.map(w=>w.hanzi))]}},select:{hanzi:true},
    })).map(w=>w.hanzi)) : [];

  const lessonTitleLookup = new Map<string, string>();
  const courseGlosses = getCourseVocabularyGlosses(activeTrack,lesson);
  for (const course of courseTrackList) {
    for (const item of course.lessons) {
      lessonTitleLookup.set(`${course.id}:${item.number}`, item.title);
    }
  }

  const items: VocabEntry[] = dbEnabled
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
        lessonNumber: item.lessonNumber,
        lessonSlug: item.lessonSlug,
        lessonTitle:
          item.trackId && item.lessonNumber
            ? lessonTitleLookup.get(`${item.trackId}:${item.lessonNumber}`) ?? null
            : null,
        orderIndex: item.orderIndex,
      }))
    : dueOnly || savedOnly ? [] : buildVocabularyPreviewEntries(activeTrack,lesson).filter(item=>Boolean(activeTrack) || !level || item.hskLevel===level);

  const reviewAtById = Object.fromEntries(dbItems.flatMap(item => {
    const date = item.progress?.[0]?.nextReviewAt;
    return date ? [[item.id, date.getTime()]] : [];
  }));
  const masteryById = Object.fromEntries(dbItems.flatMap(item=>item.progress?.length ? [[item.id,item.progress[0].masteryLevel]] : []));
  const lessonDecks = activeTrack ? {[activeTrack]:getCourseLessonDecks(activeTrack)} : {};
  const activeLessonDeck =
    activeTrack && lesson
      ? lessonDecks[activeTrack]?.find((d) => d.number === lesson)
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
          {savedOnly ? (dueOnly ? "Saved vocabulary due for review" : "Saved vocabulary") : dueOnly ? "Vocabulary due for review" : heading}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
          Study Mandarin with audio, examples, and quick recall practice.
        </p>

        {(dueOnly || savedOnly) && <p className="mt-4"><Link href="/vocabulary" className="font-bold underline">Browse all vocabulary</Link></p>}
        <VocabularyStudio
          fixedLevel={activeTrack ? undefined : level}
          initialLesson={lesson}
          initialTrack={activeTrack}
          key={`${userId}:${savedOnly}:${dueOnly}:${level ?? "all"}:${activeTrack ?? "all"}:${lesson ?? "all"}`}
          initialReviewAt={reviewAtById}
          initialReviewTime={now.getTime()}
          initialStudyFilter={dueOnly ? "due" : savedOnly ? "saved" : "all"}
          initialMastery={masteryById}
          savedHanzi={dbEnabled && userId ? savedWords : undefined}
          userId={userId}
          dueOnly={dueOnly} savedOnly={savedOnly} savedCount={savedCount}
          items={items}
          lessonDecks={lessonDecks}
        />
      </div>
    </main>
  );
}
