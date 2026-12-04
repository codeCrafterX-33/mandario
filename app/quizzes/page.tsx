import Link from "next/link";
import { ArrowRight, Headphones, BookOpen, Sparkles, Timer } from "lucide-react";
import { ExamType } from "@/generated/prisma/enums";
import { isDatabaseConfigured } from "@/lib/env-flags";
import { findHskUnitCheckpointBySlug } from "@/lib/hsk-unit-checkpoints";
import { previewQuizzes } from "@/lib/preview-data";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

const typeMeta: Record<ExamType, { label: string; icon: typeof Headphones }> = {
  [ExamType.HSK_MOCK]: { label: "Full HSK Mock", icon: Sparkles },
  [ExamType.LISTENING_QUIZ]: { label: "Listening Drill", icon: Headphones },
  [ExamType.READING_QUIZ]: { label: "Reading & Grammar", icon: BookOpen },
  [ExamType.VOCABULARY_QUIZ]: { label: "Vocabulary Quiz", icon: Sparkles },
};

export default async function QuizzesPage() {
  const quizzes = isDatabaseConfigured()
    ? await prismadb.exam.findMany({
        where: {
          examType: {
            in: [ExamType.LISTENING_QUIZ, ExamType.READING_QUIZ, ExamType.VOCABULARY_QUIZ],
          },
        },
        orderBy: [{ hskLevel: "asc" }, { title: "asc" }],
        include: { category: { select: { name: true } } },
      })
    : previewQuizzes;

  const checkpoints = quizzes.filter((q) => Boolean(findHskUnitCheckpointBySlug(q.slug)));
  const skillDrills = quizzes.filter((q) => !findHskUnitCheckpointBySlug(q.slug));

  return (
    <main className="min-h-screen bg-paper px-5 py-16 sm:px-8">
      <div className="mx-auto max-w-7xl">
        <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">
          Skill Drills &amp; Checkpoints
        </p>
        <h1 className="mt-3 text-4xl font-black tracking-tight text-ink sm:text-5xl">
          Focused Chinese Quizzes
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-7 text-zinc-600">
          5-minute unit checkpoints paired with targeted Listening, Reading, and Vocabulary drills
          to bridge your `/learn` lessons and full-length HSK mock exams.
        </p>

        {checkpoints.length > 0 && (
          <section className="mt-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-jade-700">
                  HSK 1 & 2 Workbook Checkpoints
                </p>
                <h2 className="mt-1 text-2xl font-black tracking-tight text-ink">
                  5-Minute Unit Checkpoints
                </h2>
              </div>
              <Link
                className="text-sm font-bold text-vermilion-600 hover:text-vermilion-700"
                href="/learn?track=hsk"
                prefetch={false}
              >
                Browse HSK Bookshelves →
              </Link>
            </div>

            <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {checkpoints.map((quiz) => {
                const cp = findHskUnitCheckpointBySlug(quiz.slug);
                return (
                  <article
                    className="flex flex-col justify-between rounded-3xl border border-jade-200/80 bg-white p-6 shadow-sm"
                    key={quiz.id}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-jade-50 px-3 py-1 text-xs font-bold text-jade-700">
                          <Timer size={13} />
                          HSK {cp?.hskLevel} · Unit {cp?.unitNumber} · 5 min
                        </span>
                        <span className="text-xs font-bold text-emerald-700">Free</span>
                      </div>
                      <h3 className="mt-4 text-xl font-bold text-ink">{quiz.title}</h3>
                      {cp?.description && (
                        <p className="mt-2 text-sm leading-6 text-zinc-600">{cp.description}</p>
                      )}
                      <p className="mt-3 text-xs font-semibold text-zinc-500">
                        {cp?.lessonRange} · {quiz.duration} min · {quiz.questionCount} questions
                      </p>
                    </div>

                    <div className="mt-6 flex flex-wrap items-center gap-3">
                      <Link
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white transition hover:bg-vermilion-600"
                        href={`/exam/${quiz.slug}`}
                        prefetch={false}
                      >
                        Start 5-min checkpoint <ArrowRight size={15} />
                      </Link>
                      <Link
                        className="inline-flex items-center justify-center rounded-full border border-zinc-200 px-4 py-2.5 text-xs font-bold text-zinc-700 transition hover:bg-zinc-100"
                        href="/learn?track=hsk"
                        prefetch={false}
                      >
                        Review Lessons
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        <section className="mt-14">
          <h2 className="text-2xl font-black tracking-tight text-ink">Focused Skill Drills</h2>
          <div className="mt-5 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {skillDrills.map((quiz) => {
              const meta = typeMeta[quiz.examType];
              const Icon = meta.icon;
              const isFree = Number(quiz.price) === 0;
              return (
                <article
                  className="flex flex-col justify-between rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm"
                  key={quiz.id}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-vermilion-50 px-3 py-1 text-xs font-bold text-vermilion-700">
                        <Icon size={13} />
                        {meta.label}
                      </span>
                      <span className="text-xs font-bold text-zinc-500">
                        {isFree ? "Free" : "Included"}
                      </span>
                    </div>
                    <h3 className="mt-4 text-xl font-bold text-ink">{quiz.title}</h3>
                    <p className="mt-2 text-xs font-semibold text-zinc-500">
                      {quiz.category.name} · {quiz.duration} min · {quiz.questionCount} questions
                    </p>
                  </div>

                  <Link
                    className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-bold text-white transition hover:bg-vermilion-600"
                    href={`/exam/${quiz.slug}`}
                    prefetch={false}
                  >
                    Start quiz <ArrowRight size={15} />
                  </Link>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
