import { answerReviewFor } from "@/lib/hsk-answer-review";
import { AnswerExplanation } from "@/components/results/AnswerExplanation";
import { QuestionOptionText } from "@/components/exam/QuestionOptionText";
import { reviewLanguage } from "@/lib/review-language";
import "./review.css";
import { Suspense } from "react";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { parsePage } from "@/lib/pagination";
import { PaginationLinks } from "@/components/ui/PaginationLinks";
import { QuestionBody } from "@/components/exam/QuestionBody";
import { LaoshiMessage } from "@/components/mascot/LaoshiMessage";
import Link from "next/link";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { completedExamPractice } from '@/lib/completed-exam-practice';

export const dynamic = "force-dynamic";
export const metadata = { title: "Review Queue" };

export default async function ReviewQueuePage({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = parsePage((await searchParams).page);
  const userId = await syncCurrentClerkUser();
  if (!userId) redirect("/sign-in?redirect_url=/profile/review");

  return (
    <main className="review-queue min-h-screen px-5 py-8 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <Link className="review-back text-sm font-bold text-vermilion-600" href="/profile" prefetch={false}>← Your dashboard</Link>
        <header className="review-header">
          <div>
            <h1 className="font-serif text-5xl text-ink sm:text-6xl">Review queue</h1>
            <p className="mt-3 text-zinc-700">Revisit missed and flagged questions from your completed exams.</p>
          </div>
          <Link className="inline-flex min-h-12 items-center rounded-full bg-vermilion-600 px-6 font-bold text-white hover:bg-vermilion-700" href="/profile/review/retry" prefetch={false}>Retry my mistakes →</Link>
        </header>
        <Suspense key={page} fallback={<WebScreenSkeleton variant="list" className="mt-7" label="Loading your review queue" />}>
          <ReviewQuestions userId={userId} page={page} />
        </Suspense>
      </div>
    </main>
  );
}

async function ReviewQuestions({ userId, page }: { userId: string; page: number }) {
  const rows = await completedExamPractice(userId, {}, { take: 11, skip: (page - 1) * 10 });
  const hasNext = rows.length > 10;
  const items = rows.slice(0, 10).flatMap(attempt => attempt.review.questions
    .filter(question => question.status === 'incorrect' || attempt.flags.includes(question.id))
    .map(question => ({
      ...question, attemptId: attempt.id, examTitle: attempt.title,
      reason: question.status === 'incorrect' ? 'Incorrect' : 'Flagged for review',
      practice: attempt.practice.get(question.databaseId),
    })));

  return (
    <>
      <p className="review-count">{items.length} question{items.length === 1 ? "" : "s"} on this page</p>
      {items.length === 0 ? (
        <LaoshiMessage>
          <p>{page > 1 || hasNext
            ? "There are no review questions on this page. Try another page to check your other completed exams."
            : "Incorrect answers and questions you flag for review will appear here after you finish an exam."}</p>
          <Link className="review-result" href="/hsk-exams" prefetch={false}>Browse exams →</Link>
        </LaoshiMessage>
      ) : <div className="review-list">{items.map((item) => {
        const language = reviewLanguage(item);
        const answer = language.options[item.correctAnswer];
        const bilingual = answerReviewFor(item);
        return (
        <article className="review-card" key={`${item.attemptId}-${item.databaseId}`}>
          <div className="review-card-meta"><span className="review-status">{item.reason}</span><p>{item.examTitle}</p><span className="review-number">Q{item.id}</span></div>
          <h2 className="mt-3 text-xl font-semibold leading-8 text-ink">{item.question}</h2>
          {item.presentation?.body && <QuestionBody presentation={item.presentation} />}
          {language.prompt && <p lang="zh-Latn" className="mt-1 text-base leading-relaxed text-vermilion-700">{language.prompt}</p>}
          {language.english && <p lang="en" className="mt-1 text-base text-zinc-600">{language.english}</p>}
          {item.practice && <p className="mt-3 text-sm">{item.practice.nextReviewAt
            ? `Next retry · ${item.practice.nextReviewAt.toISOString().slice(0, 10)}` : 'Reviewed'}</p>}
          <div className="review-tools">
            <details><summary className="cursor-pointer font-semibold"><span className="closed-label">Show answer</span><span className="open-label">Hide answer</span></summary>
          <div className="review-answer"><p>Correct answer</p><div><QuestionOptionText text={item.options[item.correctAnswer]} pinyin={answer?.reading} segments={item.presentation?.optionRuby?.[item.correctAnswer]} /></div>
            {answer?.english && <p lang="en">{answer.english}</p>}</div>
          {language.recording && <p lang="en" className="mt-3 text-zinc-700"><strong>Recording in English</strong> · {language.recording}</p>}
          {bilingual && <AnswerExplanation bilingual={bilingual} />}
          <p className="mt-4 text-sm leading-7 text-zinc-600">{item.explanation}</p></details>
          <Link className="review-result" href={`/results/${item.attemptId}?question=${item.id}`} prefetch={false}>Open full result →</Link>
          </div>
        </article>
      ); })}</div>}
      <div className="review-pagination"><PaginationLinks page={page} hasNext={hasNext} href="/profile/review" /></div>
    </>
  );
}
