import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { VocabularyStudio } from "@/components/vocabulary/VocabularyStudio";
import { isClerkConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function VocabularyPage({ searchParams }: { searchParams: Promise<{ level?: string }> }) {
  const { level: levelParam } = await searchParams;
  const level = /^[1-6]$/.test(levelParam ?? "") ? Number(levelParam) : undefined;
  const returnUrl = level ? `/vocabulary?level=${level}` : "/vocabulary";
  const userId = isClerkConfigured() ? await syncCurrentClerkUser() : null;
  if (!userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(returnUrl)}`);
  if (!(await canAccessLearningLibrary(userId))) redirect("/profile");

  const [items, progressRows] = await Promise.all([
    prismadb.vocabularyItem.findMany({
      where: level ? { hskLevel: level } : undefined,
      orderBy: [{ hskLevel: "asc" }, { createdAt: "asc" }],
    }),
    prismadb.vocabularyProgress.findMany({
      where: { userId },
      select: { vocabularyId: true, masteryLevel: true },
    }),
  ]);

  const masteryById = Object.fromEntries(
    progressRows.map((row) => [row.vocabularyId, row.masteryLevel]),
  );

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-6xl">
        {level ? <Link className="mb-6 inline-block text-sm font-bold text-ink" href={`/hsk-exams/level-${level}`} prefetch={false}>← HSK {level}</Link> : null}
        <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">
          Vocabulary Studio
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-ink sm:text-5xl">
          {level ? `HSK ${level} Flashcards & Recall` : "HSK 1–6 Flashcards & Recall"}
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
          Study Mandarin characters with pinyin, audio pronunciation, and real example sentences,
          then test your recall with instant multiple-choice quizzes.
        </p>

        <VocabularyStudio
          fixedLevel={level}
          key={level ?? "all"}
          initialMastery={masteryById}
          isSignedIn
          items={items.map((item) => ({
            id: item.id,
            hskLevel: item.hskLevel,
            hanzi: item.hanzi,
            pinyin: item.pinyin,
            english: item.english,
            partOfSpeech: item.partOfSpeech,
            exampleHanzi: item.exampleHanzi,
            examplePinyin: item.examplePinyin,
            exampleEnglish: item.exampleEnglish,
            audioUrl: item.audioUrl,
          }))}
        />
      </div>
    </main>
  );
}
