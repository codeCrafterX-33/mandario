import type { Prisma } from '@/generated/prisma/client';
import { getAttemptAnswers } from './exam-attempt';
import { getSnapshotQuestions, resolveAttemptQuestions } from './exam-question-snapshot';
import { storedQuestionSelect, learnerExamQuestion } from './exam-questions';
import { scoreExamAttempt } from './exam-scoring';
import { canRetryQuestion, isRetryDue, RETRY_SET_SIZE, type RetryQuestion } from './exam-review-practice';
import { parsePaperConfig, snapshotPaperConfig } from './hsk-paper';
import { prismadb } from './prismadb';

export async function completedExamPractice(userId: string, where: Prisma.ExamAttemptWhereInput, paging: {
  take: number; skip?: number; cursor?: { id: string };
}) {
  const rows = await prismadb.examAttempt.findMany({
    where: { AND: [{ userId, status: { in: ['SUBMITTED', 'AUTO_SUBMITTED'] } }, where] },
    orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }], ...paging,
    select: {
      id: true, submittedAt: true, answers: true, questionSnapshot: true, reviewQuestionIds: true,
      score: true, correctCount: true, incorrectCount: true,
      questionPractice: { select: { questionId: true, nextReviewAt: true } },
      exam: { select: { id: true, slug: true, title: true, hskLevel: true, paperConfig: true } },
    },
  });
  const legacy = [...new Set(rows.filter(row => !getSnapshotQuestions(row.questionSnapshot)).map(row => row.exam.id))];
  const fallback = legacy.length ? await prismadb.question.findMany({
    where: { examId: { in: legacy } }, orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { ...storedQuestionSelect, examId: true },
  }) : [];
  return rows.map(row => {
    const questions = resolveAttemptQuestions(row.questionSnapshot, fallback.filter(q => q.examId === row.exam.id));
    return {
      id: row.id, title: row.exam.title, level: row.exam.hskLevel, submittedAt: row.submittedAt,
      slug: row.exam.slug, percentage: Number(row.score), correctCount: row.correctCount, incorrectCount: row.incorrectCount,
      flags: row.reviewQuestionIds, practice: new Map(row.questionPractice.map(p => [p.questionId, p])),
      paperAudio: (snapshotPaperConfig(row.questionSnapshot) ?? parsePaperConfig(row.exam.paperConfig))?.audioUrl ?? null,
      review: scoreExamAttempt(questions, getAttemptAnswers(row.answers)),
    };
  });
}

export async function loadRetrySet(userId: string, attemptId?: string) {
  const now = new Date();
  const due = await prismadb.examQuestionPractice.findMany({
    where: { attempt: { userId, status: { not: 'IN_PROGRESS' } }, ...(attemptId && { attemptId }), nextReviewAt: { lte: now } },
    orderBy: [{ nextReviewAt: 'asc' }, { attemptId: 'asc' }, { questionId: 'asc' }], take: RETRY_SET_SIZE,
    select: { attemptId: true, questionId: true },
  });
  const result: RetryQuestion[] = [];
  const seen = new Set<string>();
  type Attempt = Awaited<ReturnType<typeof completedExamPractice>>[number];
  function add(attempt: Attempt, q: Attempt['review']['questions'][number]) {
    if (result.length >= RETRY_SET_SIZE || seen.has(q.databaseId) || !canRetryQuestion(q, attempt.flags) || !isRetryDue(attempt.practice.get(q.databaseId), now)) return;
    seen.add(q.databaseId);
    result.push({
      attemptId: attempt.id, examTitle: attempt.title, paperAudio: attempt.paperAudio,
      dueAt: attempt.practice.get(q.databaseId)?.nextReviewAt?.toISOString() ?? null,
      ...learnerExamQuestion(q), databaseId: q.databaseId,
    });
  }
  if (due.length) {
    const attempts = await completedExamPractice(userId, { id: { in: due.map(row => row.attemptId) } }, { take: due.length });
    for (const row of due) {
      const attempt = attempts.find(a => a.id === row.attemptId);
      const question = attempt?.review.questions.find(q => q.databaseId === row.questionId);
      if (attempt && question) add(attempt, question);
    }
  }
  const where: Prisma.ExamAttemptWhereInput = {
    ...(attemptId && { id: attemptId }), OR: [{ incorrectCount: { gt: 0 } }, { reviewQuestionIds: { isEmpty: false } }],
  };
  let cursor: string | undefined;
  while (result.length < RETRY_SET_SIZE) {
    const attempts = await completedExamPractice(userId, where, { take: 10, ...(cursor && { cursor: { id: cursor }, skip: 1 }) });
    for (const attempt of attempts) for (const question of attempt.review.questions) add(attempt, question);
    if (attempts.length < 10) break;
    cursor = attempts[attempts.length - 1].id;
  }
  return result;
}
