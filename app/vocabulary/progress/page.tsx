import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { getCourseVocabularyGlosses } from "@/lib/course-vocabulary";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

const path = "/vocabulary/progress";
const pageSize = 24;

export default async function VocabularyProgressPage({ searchParams }: {
  searchParams: Promise<{ view?: string; page?: string }>;
}) {
  const params = await searchParams;
  const view = params.view === "mastered" || params.view === "due" ? params.view : "practised";
  const requestedPage = /^\d+$/.test(params.page ?? "") ? Number(params.page) : 1;
  const pageHref = (targetView: typeof view, page = 1) => {
    const query = new URLSearchParams();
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
  const practisedWhere = { userId: userId ?? "" };
  const masteredWhere = { ...practisedWhere, masteryLevel: 5 };
  const dueWhere = { ...practisedWhere, nextReviewAt: { lte: now } };
  const filters = [
    { id: "practised", label: "Words practised", where: practisedWhere, empty: "Practise a flashcard or answer in Quick Quiz to start tracking words." },
    { id: "mastered", label: "Mastered", where: masteredWhere, empty: "Words appear here when they reach mastery level 5." },
    { id: "due", label: "Due for review", where: dueWhere, empty: "You’re caught up. Words will appear here when it’s time to review them." },
  ] as const;
  const filterIndex = filters.findIndex(filter => filter.id === view);
  const counts = available
    ? await Promise.all(filters.map(filter => prismadb.vocabularyProgress.count({ where: filter.where })))
    : [0, 0, 0];
  const pageCount = Math.max(1, Math.ceil(counts[filterIndex] / pageSize));
  const page = Math.min(Math.max(1, requestedPage), pageCount);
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
            <nav aria-label="Vocabulary progress filters" className="my-6 flex flex-wrap gap-2">
              {filters.map(({ id, label }, index) => (
                <Link key={id} href={pageHref(id)} prefetch={false} aria-current={view === id ? "page" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 py-2 text-sm font-bold ${view === id ? "border-emerald-950 bg-emerald-950 text-white" : "border-zinc-300 bg-white hover:border-zinc-500"}`}>
                  {label} <span>{counts[index]}</span>
                </Link>
              ))}
            </nav>
            {view === "due" && counts[filterIndex] > 0 && (
              <Link href="/vocabulary?due=1" prefetch={false} className={`mb-4 ${linkClass}`}>Review due words →</Link>
            )}
            {rows.length ? (
              <ul className="divide-y divide-zinc-200 rounded-2xl border border-zinc-200 bg-white">
                {rows.map(({ vocabulary: word, masteryLevel }) => (
                  <li key={word.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
                    <div className="min-w-0 break-words">
                      <p className="text-lg font-bold"><span lang="zh-Hans">{word.hanzi}</span> <span className="text-sm font-medium text-zinc-600">{word.pinyin}</span></p>
                      <p>{glosses.get(word.id) ?? word.english}</p>
                      <p className="mt-1 text-sm text-zinc-600">
                        {word.trackId === "elementary-1" ? "Elementary I" : `HSK ${word.hskLevel}`}
                        {word.lessonNumber && ` · Lesson ${word.lessonNumber}`}
                      </p>
                    </div>
                    <span className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-bold text-emerald-950">Mastery {masteryLevel}/5</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="rounded-2xl border border-zinc-200 bg-white p-6 text-zinc-600">{filters[filterIndex].empty}</p>
            )}
            {pageCount > 1 && (
              <nav aria-label="Vocabulary progress pages" className="mt-4 flex flex-wrap items-center gap-5 text-sm">
                {page > 1 && <Link href={pageHref(view, page - 1)} prefetch={false} className={linkClass}>Previous</Link>}
                <span>Page {page} of {pageCount}</span>
                {page < pageCount && <Link href={pageHref(view, page + 1)} prefetch={false} className={linkClass}>Next</Link>}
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
