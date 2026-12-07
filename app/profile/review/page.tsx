import { parsePage } from "@/lib/pagination";
import { PaginationLinks } from "@/components/ui/PaginationLinks";
import { QuestionBody } from "@/components/exam/QuestionBody";
import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { getAttemptAnswers } from "@/lib/exam-attempt";
import { getSnapshotQuestions, resolveAttemptQuestions } from "@/lib/exam-question-snapshot";
import { storedQuestionSelect } from "@/lib/exam-questions";
import { scoreExamAttempt } from "@/lib/exam-scoring";

import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";
export const metadata = { title: "Review Queue" };

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile/review");

  const rows = await prismadb.examAttempt.findMany({
    take: 11,
    skip: (page - 1) * 10,
    where: {
      userId,
      status: { in: ["SUBMITTED", "AUTO_SUBMITTED"] },
    },
    orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
    select: {
      id: true, answers: true, questionSnapshot: true, reviewQuestionIds: true,
      exam: {
        select: {
          id: true, title: true,
        },
      },
    },
  });
  const hasNext = rows.length > 10;
  const attempts = rows.slice(0, 10);

  const fallbackExamIds = [...new Set(attempts.filter(attempt => !getSnapshotQuestions(attempt.questionSnapshot)).map(attempt => attempt.exam.id))];
  const fallbackQuestions = fallbackExamIds.length ? await prismadb.question.findMany({
    where: { examId: { in: fallbackExamIds } },
    select: { ...storedQuestionSelect, examId: true },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  }) : [];

  const items = attempts.flatMap((attempt) => {
    const scored = scoreExamAttempt(
      resolveAttemptQuestions(attempt.questionSnapshot, fallbackQuestions.filter(question => question.examId === attempt.exam.id)),
      getAttemptAnswers(attempt.answers),
    );
    return scored.questions
      .filter((question) => question.status === "incorrect" || attempt.reviewQuestionIds.includes(question.id))
      .map((question) => ({
        ...question, attemptId: attempt.id, examTitle: attempt.exam.title,
        reason: question.status === "incorrect" ? "Incorrect" : "Flagged for review",
      }));
  });

  return (
    <main className="min-h-screen bg-paper px-5 py-12 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-7">
        <Link className="text-sm font-bold text-vermilion-600" href="/profile" prefetch={false}>← Your dashboard</Link>
        <header>
          <h1 className="text-3xl font-black text-ink sm:text-4xl">Your review queue</h1>
          <p className="mt-3 text-sm leading-6 text-zinc-600">Revisit incorrect and flagged questions from your completed exams.</p>
          <p className="mt-4 font-bold text-ink">{items.length} question{items.length === 1 ? "" : "s"} to revisit on this page</p>
        </header>
        {items.length === 0 ? (
          <section className="rounded-3xl border border-dashed border-zinc-300 bg-white p-8">
            <h2 className="text-lg font-bold text-ink">No review questions on this page</h2>
            <p className="mt-3 text-sm leading-6 text-zinc-600">Use the page links to browse other completed exams, or complete an exam to add review questions.</p>
            <Link className="mt-5 inline-block text-sm font-bold text-vermilion-600" href="/hsk-exams" prefetch={false}>Browse exams →</Link>
          </section>
        ) : items.map((item) => (
          <article className="rounded-3xl border border-zinc-200 bg-white p-6 sm:p-8" key={`${item.attemptId}-${item.databaseId}`}>
            <p className="text-xs font-bold uppercase tracking-wide text-vermilion-600">{item.reason} · {item.examTitle} · Q{item.id}</p>
            <h2 className="mt-4 text-lg font-bold leading-7 text-ink">{item.question}</h2>
            {item.presentation?.body && <QuestionBody presentation={item.presentation} />}
            {item.pinyin && <p className="mt-2 text-sm text-zinc-500">{item.pinyin}</p>}
            <p className="mt-4 text-sm leading-6 text-zinc-700"><strong>Correct answer</strong> · {item.options[item.correctAnswer]}</p>
            <p className="mt-3 text-sm leading-6 text-zinc-600">{item.explanation}</p>
            <Link className="mt-5 inline-block text-sm font-bold text-vermilion-600" href={`/results/${item.attemptId}?question=${item.id}`} prefetch={false}>Open full result →</Link>
          </article>
        ))}
      </div>
      <PaginationLinks page={page} hasNext={hasNext} href="/profile/review" />
    </main>
  );
}
