"use server";

import { canEditPaperSection, snapshotPaperConfig, getPaperPhase } from "@/lib/hsk-paper";
import { getAttemptAnswers } from "@/lib/exam-attempt";
import { auth } from "@clerk/nextjs/server";
import { ExamAttemptStatus } from "@/generated/prisma/enums";
import {
  normalizeAttemptState,
  type AttemptStatus,
  type DatabaseAttemptState,
} from "@/lib/exam-attempt";
import { resolveAttemptQuestions } from "@/lib/exam-question-snapshot";
import { scoreExamAttempt } from "@/lib/exam-scoring";
import { finalizeExpiredAttempt } from "@/lib/exam-finalization";
import { storedQuestionSelect } from "@/lib/exam-questions";
import { canAccessMockExam } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";

type AttemptUpdateInput = Pick<
  DatabaseAttemptState,
  | "id"
  | "currentQuestionIndex"
  | "progressRevision"
  | "reviewQuestionIds"
  | "selectedAnswers"
>;

type AttemptUpdateResult = {
  attemptId: string;
  status: AttemptStatus;
  progressRevision: number;
  accepted: boolean;
};

async function requireUserId() {
  const { userId } = await auth();
  if (!userId) {
    throw new Error("You must be signed in to save an exam attempt.");
  }
  return userId;
}

async function getOwnedAttempt(attemptId: string, userId: string) {
  const attempt = await prismadb.examAttempt.findFirst({
    where: { id: attemptId, userId },
    select: {
      id: true,
      questionSnapshot: true,
      startedAt: true,
      answers: true,
      exam: {
        select: {
          id: true,
          questions: {
            orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
            select: storedQuestionSelect,
          },
        },
      },
      expiresAt: true,
      progressRevision: true,
      status: true,
    },
  });

  if (!attempt) {
    throw new Error("Exam attempt not found.");
  }

  if (!(await canAccessMockExam(userId, attempt.exam.id))) {
    throw new Error("You no longer have access to this exam.");
  }

  return attempt;
}

function sanitizeAttemptState(input: AttemptUpdateInput, questionCount: number) {
  if (
    !Number.isInteger(input.progressRevision) ||
    input.progressRevision < 1 ||
    input.progressRevision > 2_147_483_647 ||
    !Number.isFinite(input.currentQuestionIndex) ||
    !Array.isArray(input.reviewQuestionIds)
  ) {
    throw new Error("Invalid attempt progress.");
  }

  const state = normalizeAttemptState(input);
  const maxQuestionId = Math.max(questionCount, 1);

  return {
    currentQuestionIndex: Math.min(
      state.currentQuestionIndex,
      Math.max(questionCount - 1, 0),
    ),
    reviewQuestionIds: state.reviewQuestionIds.filter(
      (questionId) => questionId <= maxQuestionId,
    ),
    selectedAnswers: Object.fromEntries(
      Object.entries(state.selectedAnswers).filter(([questionId]) => {
        const numericQuestionId = Number(questionId);
        return numericQuestionId > 0 && numericQuestionId <= maxQuestionId;
      }),
    ),
  };
}

export async function saveAttemptProgress(
  input: AttemptUpdateInput,
): Promise<AttemptUpdateResult> {
  const userId = await requireUserId();
  const attempt = await getOwnedAttempt(input.id, userId);

  if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
    return {
      attemptId: attempt.id,
      status: attempt.status,
      progressRevision: attempt.progressRevision,
      accepted: false,
    };
  }

  const now = new Date();
  if (attempt.expiresAt <= now) {
    return finalizeExpiredAttempt(attempt.id, userId);
  }

  const questions = resolveAttemptQuestions(
    attempt.questionSnapshot,
    attempt.exam.questions,
  );
  const sanitized = sanitizeAttemptState(input, questions.length);
  const paper = snapshotPaperConfig(attempt.questionSnapshot);
  const previousAnswers = getAttemptAnswers(attempt.answers);
  if (paper) {
    // Locked sections retain only previously acknowledged answers. Client timestamps are never trusted.
    for (const question of questions) {
      if (!canEditPaperSection(question.section, paper, attempt.startedAt.getTime(), now.getTime())) {
        delete sanitized.selectedAnswers[question.id];
        if (previousAnswers[question.id] !== undefined) sanitized.selectedAnswers[question.id] = previousAnswers[question.id];
      }
    }
  }
  for (const question of questions) {
    if (sanitized.selectedAnswers[question.id] >= question.options.length) delete sanitized.selectedAnswers[question.id];
  }
  const score = scoreExamAttempt(questions, sanitized.selectedAnswers);

  const updated = await prismadb.examAttempt.updateMany({
    where: {
      id: attempt.id,
      userId,
      status: ExamAttemptStatus.IN_PROGRESS,
      progressRevision: attempt.progressRevision < input.progressRevision ? attempt.progressRevision : -1,
      expiresAt: { gt: now },
    },
    data: {
      answers: sanitized.selectedAnswers,
      currentQuestionIndex: sanitized.currentQuestionIndex,
      progressRevision: input.progressRevision,
      reviewQuestionIds: sanitized.reviewQuestionIds,
      score: score.percentage,
      correctCount: score.correctCount,
      incorrectCount: score.incorrectCount,
    },
  });

  if (updated.count === 1) {
    return {
      attemptId: attempt.id,
      status: ExamAttemptStatus.IN_PROGRESS,
      progressRevision: input.progressRevision,
      accepted: true,
    };
  }

  const latest = await prismadb.examAttempt.findFirst({
    where: { id: attempt.id, userId },
    select: { status: true, progressRevision: true, expiresAt: true },
  });

  if (!latest) throw new Error("Exam attempt not found.");
  if (latest.status === ExamAttemptStatus.IN_PROGRESS && latest.expiresAt <= new Date()) {
    return finalizeExpiredAttempt(attempt.id, userId);
  }

  return {
    attemptId: attempt.id,
    status: latest.status,
    progressRevision: latest.progressRevision,
    accepted: false,
  };
}

export async function submitAttempt(
  input: AttemptUpdateInput,
): Promise<AttemptUpdateResult> {
  const userId = await requireUserId();
  const attempt = await getOwnedAttempt(input.id, userId);

  if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
    return {
      attemptId: attempt.id,
      status: attempt.status,
      progressRevision: attempt.progressRevision,
      accepted: false,
    };
  }

  const now = new Date();
  if (attempt.expiresAt <= now) {
    return finalizeExpiredAttempt(attempt.id, userId);
  }

  const questions = resolveAttemptQuestions(
    attempt.questionSnapshot,
    attempt.exam.questions,
  );
  const sanitized = sanitizeAttemptState(input, questions.length);
  const paper = snapshotPaperConfig(attempt.questionSnapshot);
  if (paper && getPaperPhase(paper, attempt.startedAt.getTime(), now.getTime()).phase !== "READING") throw new Error("Complete the listening and transfer periods before submitting the paper.");
  const previousAnswers = getAttemptAnswers(attempt.answers);
  if (paper) {
    // Locked sections retain only previously acknowledged answers. Client timestamps are never trusted.
    for (const question of questions) {
      if (!canEditPaperSection(question.section, paper, attempt.startedAt.getTime(), now.getTime())) {
        delete sanitized.selectedAnswers[question.id];
        if (previousAnswers[question.id] !== undefined) sanitized.selectedAnswers[question.id] = previousAnswers[question.id];
      }
    }
  }
  for (const question of questions) {
    if (sanitized.selectedAnswers[question.id] >= question.options.length) delete sanitized.selectedAnswers[question.id];
  }
  const score = scoreExamAttempt(questions, sanitized.selectedAnswers);

  const updated = await prismadb.examAttempt.updateMany({
    where: {
      id: attempt.id,
      userId,
      status: ExamAttemptStatus.IN_PROGRESS,
      progressRevision: attempt.progressRevision < input.progressRevision ? attempt.progressRevision : -1,
      expiresAt: { gt: now },
    },
    data: {
      answers: sanitized.selectedAnswers,
      currentQuestionIndex: sanitized.currentQuestionIndex,
      progressRevision: input.progressRevision,
      reviewQuestionIds: sanitized.reviewQuestionIds,
      score: score.percentage,
      correctCount: score.correctCount,
      incorrectCount: score.incorrectCount,
      status: ExamAttemptStatus.SUBMITTED,
      submittedAt: now,
    },
  });

  if (updated.count === 1) {
    return {
      attemptId: attempt.id,
      status: ExamAttemptStatus.SUBMITTED,
      progressRevision: input.progressRevision,
      accepted: true,
    };
  }

  const latest = await prismadb.examAttempt.findFirst({
    where: { id: attempt.id, userId },
    select: { status: true, progressRevision: true, expiresAt: true },
  });

  if (!latest) throw new Error("Exam attempt not found.");
  if (latest.status === ExamAttemptStatus.IN_PROGRESS && latest.expiresAt <= new Date()) {
    return finalizeExpiredAttempt(attempt.id, userId);
  }

  return {
    attemptId: attempt.id,
    status: latest.status,
    progressRevision: latest.progressRevision,
    accepted: false,
  };
}
