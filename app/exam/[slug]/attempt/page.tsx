import { notFound, redirect } from "next/navigation";
import { ExamAttemptStatus } from "@/generated/prisma/enums";
import { ExamEngine } from "@/components/exam/ExamEngine";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { snapshotPaperConfig } from "@/lib/hsk-paper";
import { getAttemptAnswers } from "@/lib/exam-attempt";
import { finalizeExpiredAttempt } from "@/lib/exam-finalization";
import { resolveAttemptQuestions } from "@/lib/exam-question-snapshot";
import { storedQuestionSelect } from "@/lib/exam-questions";
import { prismadb } from "@/lib/prismadb";

export const dynamic = "force-dynamic";

export default async function ExamAttemptPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const userId = await syncCurrentClerkUser();

  if (!userId) {
    redirect(`/sign-in?redirect_url=/exam/${slug}/attempt`);
  }

  const exam = await prismadb.exam.findUnique({
    where: { slug },
    include: {
      category: { select: { name: true } },
      questions: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        select: storedQuestionSelect,
      },
    },
  });

  if (!exam) {
    notFound();
  }

  if (!(await canAccessLearningLibrary(userId))) {
    redirect("/profile/access");
  }

  const attempt = await prismadb.examAttempt.findFirst({
    where: { userId, examId: exam.id, status: "IN_PROGRESS" },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  if (!attempt) redirect(`/exam/${exam.slug}/start`);

  if (attempt.status === ExamAttemptStatus.IN_PROGRESS && attempt.expiresAt <= new Date()) {
    await finalizeExpiredAttempt(attempt.id, userId);
    redirect(`/results/${attempt.id}`);
  }

  if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
    redirect(`/results/${attempt.id}`);
  }

  const questions = resolveAttemptQuestions(attempt.questionSnapshot, exam.questions);

  return (
    <ExamEngine
      key={`${attempt.id}:${attempt.expiresAt.getTime()}`}
      serverTimeMs={Date.now()}
      paperConfig={snapshotPaperConfig(attempt.questionSnapshot)}
      allowPinyinToggle={exam.allowPinyinToggle}
      categoryTitle={exam.category.name}
      durationSeconds={attempt.durationSeconds}
      initialAttempt={{
        id: attempt.id,
        currentQuestionIndex: attempt.currentQuestionIndex,
        progressRevision: attempt.progressRevision,
        selectedAnswers: getAttemptAnswers(attempt.answers),
        reviewQuestionIds: attempt.reviewQuestionIds,
        expiresAt: attempt.expiresAt.toISOString(),
        status: attempt.status,
      }}
      showDeveloperReset={process.env.NODE_ENV === "development"}
      questions={questions.map((q) => ({
        id: q.id,
        section: q.section,
        question: q.question,
        pinyin: q.pinyin,
        audioUrl: q.audioUrl,
        options: q.options,
        presentation: q.presentation,
      }))}
      slug={exam.slug}
      title={exam.title}
    />
  );
}
