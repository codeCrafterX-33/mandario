import "./review.css";
import { parsePage } from "@/lib/pagination";
import { PaginationLinks } from "@/components/ui/PaginationLinks";
import { QuestionBody } from "@/components/exam/QuestionBody";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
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
    <main className="review-queue min-h-screen px-5 py-10 sm:px-8 sm:py-14">
      <div className="mx-auto max-w-5xl">
        <Link className="review-back text-sm font-bold text-vermilion-600" href="/profile" prefetch={false}>← Your dashboard</Link>
        <header className="review-header">
          <p className="review-eyebrow">Your study desk · Review & refine</p>
          <h1 className="mt-3 text-4xl font-black tracking-tight text-ink sm:text-5xl">Your review queue</h1>
          <p className="mt-4 text-sm leading-7 text-zinc-600">Revisit incorrect and flagged questions from your completed exams.</p>
          <p className="review-count">{items.length} question{items.length === 1 ? "" : "s"} to revisit on this page</p>
        </header>
        {items.length === 0 ? (
          <LaoshiMessage>
            <p>{page > 1 || hasNext
              ? "There are no review questions on this page. Try another page to check your other completed exams."
              : "Incorrect answers and questions you flag for review will appear here after you finish an exam."}</p>
            <Link className="review-result" href="/hsk-exams" prefetch={false}>Browse exams →</Link>
          </LaoshiMessage>
        ) : <div className="review-list">{items.map((item) => (
          <article className="review-card" key={`${item.attemptId}-${item.databaseId}`}>
            <div className="review-card-meta"><span className="review-status">{item.reason}</span><p>{item.examTitle}</p><span className="review-number">Q{item.id}</span></div>
            <h2 className="mt-5 text-xl font-bold leading-8 text-ink">{item.question}</h2>
            {item.presentation?.body && <QuestionBody presentation={item.presentation} />}
            {item.pinyin && <p className="mt-2 text-sm text-zinc-500">{item.pinyin}</p>}
            <div className="review-answer"><p>Correct answer</p><div>{item.options[item.correctAnswer]}</div></div>
            <p className="mt-4 text-sm leading-7 text-zinc-600">{item.explanation}</p>
            <Link className="review-result" href={`/results/${item.attemptId}?question=${item.id}`} prefetch={false}>Open full result →</Link>
          </article>
        ))}</div>}
        <div className="review-pagination"><PaginationLinks page={page} hasNext={hasNext} href="/profile/review" /></div>
      </div>
    </main>
  );
}
