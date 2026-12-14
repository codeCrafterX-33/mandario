import { reviewLanguage } from "@/lib/review-language";
import "@/components/results/results-page.css";
import { snapshotPaperConfig } from "@/lib/hsk-paper";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ExamAttemptStatus } from "@/generated/prisma/enums";
import { ResultsSummary } from "@/components/results/ResultsSummary";
import { ReviewPanel } from "@/components/results/ReviewPanel";
import { canRetryQuestion } from "@/lib/exam-review-practice";
import { examPracticeAction } from "@/lib/exam-practice";
import { checkpointReviewHref, findUnitCheckpointBySlug } from "@/lib/unit-checkpoints";
import { getAttemptAnswers } from "@/lib/exam-attempt";
import { resolveAttemptQuestions } from "@/lib/exam-question-snapshot";
import { storedQuestionSelect } from "@/lib/exam-questions";
import { answerReviewFor } from "@/lib/hsk-answer-review";
import { listeningReadingPracticePoints, scoreExamAttempt } from "@/lib/exam-scoring";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ExamResultsPage({
  params,
  searchParams,
}: {
  params: Promise<{ attemptId: string }>;
  searchParams: Promise<{ question?: string }>;
}) {
  const { attemptId } = await params;
  const { question } = await searchParams;
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const attempt = await prismadb.examAttempt.findFirst({
    where: { id: attemptId, userId },
    include: {
      questionPractice: { select: { questionId: true } },
      exam: {
        select: {
          slug: true,
          title: true,
          hskLevel: true,
          questions: {
            orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
            select: storedQuestionSelect,
          },
        },
      },
    },
  });

  if (!attempt) {
    notFound();
  }

  if (!(await canAccessLearningLibrary(userId))) {
    redirect("/profile");
  }

  if (attempt.status === ExamAttemptStatus.IN_PROGRESS) {
    redirect(`/exam/${attempt.exam.slug}/attempt`);
  }

  const questions = resolveAttemptQuestions(
    attempt.questionSnapshot,
    attempt.exam.questions,
  );
  const review = scoreExamAttempt(questions, getAttemptAnswers(attempt.answers));
  const checkpoint = findUnitCheckpointBySlug(attempt.exam.slug);
  const elementary = checkpoint?.hskLevel === null ? checkpoint : null;
  const nextPractice = examPracticeAction(attempt.exam.hskLevel, review.questions);
  const percentage = Number(attempt.score);
  const practicePoints = listeningReadingPracticePoints(attempt.exam.slug, review);
  const listeningReadingPractice = practicePoints !== null;
  const requestedQuestionId = Number.parseInt(question ?? "", 10);
  const initialQuestionId = review.questions.some((q) => q.id === requestedQuestionId)
    ? requestedQuestionId
    : undefined;

  return (
    <main className="results-page min-h-screen px-4 pt-8 pb-16 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <Link className="text-sm font-bold text-vermilion-600 hover:text-vermilion-700" href={elementary ? "/quizzes?track=elementary-1" : "/hsk-exams"} prefetch={false}>
          ← Back to {elementary ? "Elementary quizzes" : "HSK Exams"}
        </Link>

        <header className="mt-6">
          <p className="text-xs font-bold uppercase tracking-widest text-vermilion-600">
            Exam Results
          </p>
          <h1 className="mt-2 font-serif text-4xl text-ink sm:text-5xl">
            {attempt.exam.title}
          </h1>
        </header>

        {snapshotPaperConfig(attempt.questionSnapshot) ? <p className="mt-5 rounded-xl bg-white p-4 text-sm text-zinc-600">{review.reviewCount ? `Practice accuracy covers ${review.objectiveCount} automatically graded questions. The ${review.reviewCount} writing responses are saved for self-review against source answers and are excluded from this percentage; it is not a full-paper pass or fail result.` : listeningReadingPractice ? `Listening and reading are each estimated out of 100 points. A combined 120/200 is the app's practice pass mark. Full HSK 3–6 papers also include writing and are scored out of 300.` : `Practice accuracy counts correct answers out of ${questions.length}.`} This is not an official scaled HSK certificate score.</p> : null}
        <div className="mt-8">
          <ResultsSummary
            correctCount={attempt.correctCount}
            incorrectCount={attempt.incorrectCount}
            isPassed={practicePoints === null ? percentage >= 60 : practicePoints >= 120}
            percentage={percentage}
            sections={review.sections}
            totalQuestions={questions.length}
            unansweredCount={review.unansweredCount}
            objectiveCount={review.objectiveCount}
            reviewCount={review.reviewCount}
            listeningReadingPractice={listeningReadingPractice}
            practicePoints={practicePoints}
          />
        </div>

        <nav aria-label="Exam follow-up" className="mt-6 flex flex-wrap items-center gap-4 text-sm font-bold">
          {elementary && <Link className="inline-flex min-h-11 items-center underline" href={checkpointReviewHref(elementary)} prefetch={false}>Review Unit {elementary.unitNumber} lessons</Link>}
          {review.questions.some(q => canRetryQuestion(q, attempt.reviewQuestionIds)) && <Link className="inline-flex min-h-11 items-center rounded-full bg-vermilion-600 px-5 text-white hover:bg-vermilion-700" prefetch={false} href={`/profile/review/retry?attempt=${attempt.id}`}>Retry my mistakes</Link>}
          {attempt.exam.hskLevel && <Link className="inline-flex min-h-11 items-center underline" href={`/profile/progress?level=${attempt.exam.hskLevel}#hsk-readiness`}>HSK readiness by skill</Link>}
          <Link className="inline-flex min-h-11 items-center underline" href={`/exam/${attempt.exam.slug}/start`} prefetch={false}>Retake Exam</Link>
        </nav>

        {nextPractice && (
          <section className="mt-4 flex flex-wrap items-center justify-between gap-4 border-y border-emerald-900/20 bg-paper/80 p-4" aria-labelledby="exam-next-practice">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-emerald-900">Recommended practice</p>
              <h2 id="exam-next-practice" className="mt-2 text-xl font-bold text-ink">{nextPractice.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-zinc-700">{nextPractice.detail}</p>
            </div>
            <Link className="inline-flex min-h-11 items-center text-sm font-bold text-jade-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-900" href={nextPractice.href} prefetch={false}>
              {nextPractice.action} →
            </Link>
          </section>
        )}

        <ReviewPanel languages={Object.fromEntries(review.questions.map(q => [q.databaseId, reviewLanguage(q)]))} attemptId={attempt.id} reviewedQuestions={attempt.questionPractice.map(row => row.questionId)} initialQuestionId={initialQuestionId} questions={review.questions} answerReviews={Object.fromEntries(review.questions.flatMap(q => { const content = answerReviewFor(q); return content ? [[q.databaseId, content]] : []; }))} />
      </div>
    </main>
  );
}
