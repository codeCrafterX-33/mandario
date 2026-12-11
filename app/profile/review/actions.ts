'use server';
import { revalidatePath } from 'next/cache';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { completedExamPractice } from '@/lib/completed-exam-practice';
import { canRetryQuestion, RETRY_DELAY_MS } from '@/lib/exam-review-practice';
import { scoreExamAttempt } from '@/lib/exam-scoring';
import { prismadb } from '@/lib/prismadb';
import type { AttemptAnswer } from '@/lib/exam-attempt';

async function ownedQuestion(attemptId: string, questionId: string) {
  if (typeof attemptId !== 'string' || !attemptId || attemptId.length > 160 ||
    typeof questionId !== 'string' || !questionId || questionId.length > 160) return null;
  const userId = await getLearningProgressUserId();
  if (!userId) return null;
  const [attempt] = await completedExamPractice(userId, { id: attemptId }, { take: 1 });
  const question = attempt?.review.questions.find(q => q.databaseId === questionId);
  return question ? { attempt, question } : null;
}

export async function markWritingReviewed(attemptId: string, questionId: string) {
  const owned = await ownedQuestion(attemptId, questionId);
  if (!owned || owned.question.section !== 'WRITING' || owned.question.status !== 'review') return false;
  await prismadb.examQuestionPractice.createMany({ data: [{ attemptId, questionId }], skipDuplicates: true });
  revalidatePath('/profile/progress');
  revalidatePath(`/results/${attemptId}`);
  return true;
}

export async function submitRetry(attemptId: string, questionId: string, answer: AttemptAnswer, dueAt: string | null) {
  const owned = await ownedQuestion(attemptId, questionId);
  if (!owned || !canRetryQuestion(owned.question, owned.attempt.flags)) return null;
  const { question } = owned;
  const valid = question.presentation?.responseMode === 'TEXT_EXACT'
    ? typeof answer === 'string' && answer.trim().length > 0 && answer.length <= 500
    : typeof answer === 'number' && Number.isInteger(answer) && answer >= 0 && answer < question.options.length;
  if (!valid || (dueAt !== null && (typeof dueAt !== 'string' || dueAt.length > 30 || !Number.isFinite(Date.parse(dueAt))))) return null;
  const correct = scoreExamAttempt([question], { [question.id]: answer }).correctCount === 1;
  const now = new Date();
  const nextReviewAt = correct ? null : new Date(now.getTime() + RETRY_DELAY_MS);
  const state = await prismadb.$transaction(async tx => {
    // A second submit from this tab or another device reuses the first saved outcome.
    if (dueAt === null) {
      await tx.examQuestionPractice.createMany({ data: [{ attemptId, questionId, nextReviewAt }], skipDuplicates: true });
    } else {
      await tx.examQuestionPractice.updateMany({
        where: { attemptId, questionId, nextReviewAt: { equals: new Date(dueAt), lte: now } }, data: { nextReviewAt },
      });
    }
    return tx.examQuestionPractice.findUnique({ where: { attemptId_questionId: { attemptId, questionId } } });
  });
  if (!state) return null;
  revalidatePath('/profile/review');
  return {
    correct: state.nextReviewAt === null, nextReviewAt: state.nextReviewAt?.toISOString() ?? null,
    correctAnswer: question.options[question.correctAnswer], explanation: question.explanation,
  };
}
