import Link from "next/link";
import Image from "next/image";
import { Star } from "lucide-react";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import { VocabularyProgressFilters } from "@/components/vocabulary/VocabularyProgressFilters";
import { hskTrackIds } from "@/lib/chinese-course-types";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { getCourseVocabularyGlosses, getCourseLessonDecks, parseVocabularyQuery } from "@/lib/course-vocabulary";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

const path = "/vocabulary/progress";
const pageSize = 8;

export default async function VocabularyProgressPage({ searchParams }: {
  searchParams: Promise<{ view?: string; page?: string; course?: string; level?: string; track?: string; lesson?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === "mastered" || params.view === "due" ? params.view : "practised";
  const { level, track, lesson } = parseVocabularyQuery({ ...params, track: params.track ?? params.course });
  const activeTrack = track ?? (lesson ? "hsk-1" : undefined);
  const decks = Object.fromEntries([...hskTrackIds, "elementary-1" as const].map(id => [id, getCourseLessonDecks(id)]));
  const activeLesson = activeTrack && lesson ? decks[activeTrack].find(deck => deck.number === lesson) : undefined;
  const studyScope = activeLesson
    ? ` from Lesson ${activeLesson.number} (${activeLesson.title})`
    : activeTrack ? " in this deck" : level ? ` for HSK ${level}` : "";
  const studyQuery = new URLSearchParams();
  if (level && !activeTrack) studyQuery.set("level", String(level));
  if (activeTrack) studyQuery.set("track", activeTrack);
  if (lesson) studyQuery.set("lesson", String(lesson));
  const flashcardsHref = studyQuery.size ? `/vocabulary?${studyQuery}` : "/vocabulary";
  const requestedPage = /^\d+$/.test(params.page ?? "") ? Number(params.page) : 1;
  const pageHref = (targetView: typeof view, page = 1) => {
    const query = new URLSearchParams(studyQuery);
    if (targetView !== "practised") query.set("view", targetView);
    if (page > 1) query.set("page", String(page));
    return query.size ? `${path}?${query}` : path;
  };

  const clerkEnabled = isClerkConfigured();
  const userId = clerkEnabled ? await syncCurrentClerkUser() : null;
  if (clerkEnabled && !userId) {
    redirect(`/sign-in?redirect_url=${encodeURIComponent(pageHref(view, requestedPage))}`);
  }
  if (userId && !(await canAccessLearningLibrary(userId))) redirect("/profile");

  const now = new Date();
  const available = Boolean(userId) && isDatabaseConfigured();
  const practisedWhere = {
    userId: userId ?? "",
    ...((activeTrack || level) ? { vocabulary: {
      ...(activeTrack ? { trackId: activeTrack } : { hskLevel: level }),
      ...(lesson ? { lessonNumber: lesson } : {}),
    } } : {}),
  };
  const masteredWhere = { ...practisedWhere, masteryLevel: 5 };
  const dueWhere = { ...practisedWhere, vocabulary: {...practisedWhere.vocabulary, archivedAt:null}, nextReviewAt: { lte: now } };
  const filters = [
    { id: "practised", label: "Words practised", where: practisedWhere },
    { id: "mastered", label: "Mastered", where: masteredWhere },
    { id: "due", label: "Due for review", where: dueWhere },
  ] as const;
  const filterIndex = filters.findIndex(filter => filter.id === view);
  const counts = available
    ? await Promise.all(filters.map(filter => prismadb.vocabularyProgress.count({ where: filter.where })))
    : [0, 0, 0];
  const isCaughtUp = view === "due" && counts[0] > 0;
  const emptyMessage = isCaughtUp
    ? "You’re caught up here. Words will appear when it’s time to review them."
    : view === "mastered" && counts[0] > 0
      ? `Keep practising the flashcards${studyScope}. Each word will appear here when it earns five mastery stars.`
      : `Practise the flashcards${studyScope} to start tracking your progress here.`;
  const pageCount = Math.max(1, Math.ceil(counts[filterIndex] / pageSize));
  const page = Math.min(Math.max(1, requestedPage), pageCount);
  const visiblePages = [...new Set([1, ...Array.from({ length: 5 }, (_, index) => page - 2 + index), pageCount])]
    .filter(value => value >= 1 && value <= pageCount).sort((a, b) => a - b);
  const rows = available ? await prismadb.vocabularyProgress.findMany({
    where: filters[filterIndex].where,
    orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
    skip: (page - 1) * pageSize,
    take: pageSize,
    select: {
      masteryLevel: true,
      vocabulary: {
        select: { id: true, hanzi: true, pinyin: true, english: true, hskLevel: true, trackId: true, lessonNumber: true },
      },
    },
  }) : [];
  const glosses = getCourseVocabularyGlosses();
  const linkClass = "inline-flex min-h-11 items-center font-bold text-emerald-950 underline underline-offset-4";

  return (
    <main
      className="min-h-screen bg-paper bg-[length:auto_100vh] bg-top bg-repeat-y px-5 py-16 text-ink sm:bg-[length:100%_auto] sm:px-8"
      style={{
        backgroundImage: "linear-gradient(rgba(250, 247, 242, 0.90), rgba(250, 247, 242, 0.94)), url('/images/mandario/vocabulary-progress-cards.webp')",
      }}
    >
      <div className="mx-auto max-w-4xl">
        <Link href="/vocabulary" prefetch={false} className={linkClass}>← Vocabulary Studio</Link>
        <header className="mt-4 grid items-center gap-6 sm:grid-cols-[1.2fr_1fr] sm:gap-8">
          <div>
            <h1 className="text-4xl font-black tracking-tight sm:text-5xl">Vocabulary progress</h1>
            <p className="mt-4 max-w-2xl text-zinc-600">
              Flashcard ratings and Quick Quiz answers update each word’s mastery. A word is marked mastered when it reaches level 5.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl bg-[#f2e4c8]">
            <Image
              src="/images/mandario/vocabulary-progress-cards.webp"
              alt="Watercolor vocabulary cards pairing 山 with mountains, 水 with a river, and 木 with a tree."
              width={1200}
              height={800}
              sizes="(max-width: 639px) calc(100vw - 40px), 390px"
              priority
              className="h-auto w-full"
            />
          </div>
        </header>

        {available ? (
          <>
            <VocabularyProgressFilters level={level} track={activeTrack} lesson={lesson} view={view} decks={decks} />
            <nav aria-label="Vocabulary progress filters" className="my-6 flex flex-wrap gap-2">
              {filters.map(({ id, label }, index) => (
                <Link key={id} href={pageHref(id)} prefetch={false} aria-current={view === id ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${view === id ? "border-emerald-950 bg-emerald-950 text-white" : "border-zinc-300 bg-white hover:border-zinc-500"}`}>
                  {label} <span>{counts[index]}</span>
                </Link>
              ))}
            </nav>
            {view === "due" && counts[filterIndex] > 0 && (
              <Link href={`/vocabulary?${new URLSearchParams([...studyQuery, ["due","1"]])}`} prefetch={false} className={`mb-4 ${linkClass}`}>Review due words →</Link>
            )}
            {rows.length ? (
              <ul className="grid gap-4 sm:grid-cols-2">
                {rows.map(({ vocabulary: word, masteryLevel }) => (
                  <li key={word.id} className={`flex min-w-0 flex-col rounded-2xl border bg-gradient-to-br from-[#fffdf7] to-[#f6f0e3] p-6 shadow-[0_4px_18px_rgba(58,47,26,0.05)] ${masteryLevel === 5 ? "border-emerald-900/25" : "border-[#dcd3c2]"}`}>
                    <div className="min-w-0 flex-1 break-words">
                      <p className="mb-5 text-xs font-semibold tracking-wide text-zinc-500">
                        {word.trackId === "elementary-1" ? "Elementary I" : `HSK ${word.hskLevel}`}
                        {word.lessonNumber && ` · Lesson ${word.lessonNumber}`}
                      </p>
                      <p lang="zh-Hans" className="text-4xl font-medium leading-tight text-emerald-950">{word.hanzi}</p>
                      <p className="mt-2 text-base text-emerald-900/80">{word.pinyin}</p>
                      <p className="mt-3 leading-relaxed text-zinc-700">{glosses.get(word.id) ?? word.english}</p>
                    </div>
                    <div className="mt-6 border-t border-[#ded6c6] pt-4">
                      <div className="flex items-center justify-between gap-3 text-xs font-semibold text-emerald-950">
                        <span>{masteryLevel === 5 ? "Mastered" : "Mastery"}</span>
                        <span>{masteryLevel}/5</span>
                      </div>
                      <div aria-hidden="true" className="mt-2 flex gap-1.5">
                        {Array.from({ length: 5 }, (_, index) => (
                          <Star
                            key={index}
                            size={18}
                            className={index < masteryLevel ? "fill-emerald-800 text-emerald-800" : "text-stone-500"}
                          />
                        ))}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <LaoshiMessage>
                <p>{emptyMessage}</p>
                {!isCaughtUp && (
                  <Link href={flashcardsHref} prefetch={false} className={linkClass}>
                    {activeLesson ? "Practise lesson flashcards" : "Practise flashcards"} →
                  </Link>
                )}
              </LaoshiMessage>
            )}
            {pageCount > 1 && (
              <nav aria-label="Vocabulary progress pages" className="mt-6 flex flex-wrap items-center justify-center gap-2 text-sm">
                <p className="mb-2 w-full text-center text-zinc-600">Words {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, counts[filterIndex])} of {counts[filterIndex]}</p>
                {page > 1 && <Link href={pageHref(view, page - 1)} prefetch={false} className="inline-flex min-h-11 items-center rounded-xl border border-[#dcd3c2] bg-[#fffdf7] px-4 font-semibold">← Previous</Link>}
                {visiblePages.map((number, index) => (
                  <span key={number} className="inline-flex items-center gap-2">
                    {index > 0 && number - visiblePages[index - 1] > 1 && <span className="px-1 text-zinc-500">…</span>}
                    <Link href={pageHref(view, number)} prefetch={false} aria-label={`Page ${number}`} aria-current={page === number ? "page" : undefined}
                      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border px-3 font-semibold ${page === number ? "border-emerald-950 bg-emerald-950 text-white" : "border-[#dcd3c2] bg-[#fffdf7] hover:border-emerald-900"}`}>{number}</Link>
                  </span>
                ))}
                {page < pageCount && <Link href={pageHref(view, page + 1)} prefetch={false} className="inline-flex min-h-11 items-center rounded-xl border border-[#dcd3c2] bg-[#fffdf7] px-4 font-semibold">Next →</Link>}
              </nav>
            )}
          </>
        ) : (
          <p className="mt-6">Account vocabulary progress is currently unavailable.</p>
        )}
      </div>
    </main>
  );
}
