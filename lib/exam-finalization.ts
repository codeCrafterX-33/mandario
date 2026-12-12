import "server-only";

import { ExamAttemptStatus } from "@/generated/prisma/enums";
import { getAttemptAnswers } from "@/lib/exam-attempt";
import { resolveAttemptQuestions } from "@/lib/exam-question-snapshot";
import { scoreExamAttempt } from "@/lib/exam-scoring";
import { storedQuestionSelect } from "@/lib/exam-questions";
import { prismadb } from "@/lib/prismadb";

export async function finalizeExpiredAttempt(attemptId: string, userId: string) {
  for (let retry = 0; retry < 5; retry += 1) {
    const attempt = await prismadb.examAttempt.findFirst({
      where: { id: attemptId, userId },
      select: {
        id: true,
        answers: true,
        currentQuestionIndex: true,
        reviewQuestionIds: true,
        questionSnapshot: true,
        expiresAt: true,
        progressRevision: true,
        status: true,
        exam: {
          select: {
            questions: {
              orderBy: [{ createdAt: "asc" }, { id: "asc" }],
              select: storedQuestionSelect,
            },
          },
        },
      },
    });
    if (!attempt) throw new Error("Exam attempt not found.");
    const result = {
      attemptId: attempt.id,
      status: attempt.status,
      progressRevision: attempt.progressRevision,
      accepted: false,
      expiresAt: attempt.expiresAt.toISOString(),
      savedState: {
        currentQuestionIndex: attempt.currentQuestionIndex,
        reviewQuestionIds: attempt.reviewQuestionIds,
        selectedAnswers: getAttemptAnswers(attempt.answers),
      },
    };
    const now = new Date();
    if (attempt.status !== ExamAttemptStatus.IN_PROGRESS || attempt.expiresAt > now) {
      return result;
    }

    const score = scoreExamAttempt(
      resolveAttemptQuestions(attempt.questionSnapshot, attempt.exam.questions),
      getAttemptAnswers(attempt.answers),
    );
    const updated = await prismadb.examAttempt.updateMany({
      where: {
        id: attempt.id,
        userId,
        status: ExamAttemptStatus.IN_PROGRESS,
        progressRevision: attempt.progressRevision,
        expiresAt: { lte: now },
      },
      data: {
        score: score.percentage,
        correctCount: score.correctCount,
        incorrectCount: score.incorrectCount,
        status: ExamAttemptStatus.AUTO_SUBMITTED,
        submittedAt: attempt.expiresAt,
      },
    });
    if (updated.count === 1) {
      return { ...result, status: ExamAttemptStatus.AUTO_SUBMITTED };
    }
  }
  throw new Error("Your attempt changed while it was being finalized. Please try again.");
}
