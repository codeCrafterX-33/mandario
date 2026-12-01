"use server";

import { canEditPaperSection, snapshotPaperConfig, startReadingAfterReview } from "@/lib/hsk-paper";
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
import { storedQuestionSelect, type ExamQuestion } from "@/lib/exam-questions";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";

type AttemptUpdateInput = Pick<
  DatabaseAttemptState,
  | "id"
  | "currentQuestionIndex"
  | "expiresAt"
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
      durationSeconds: true,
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

  if (!(await canAccessLearningLibrary(userId))) {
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

function removeInvalidQuestionAnswers(answers: Record<number, number | string>, questions: ExamQuestion[]) {
  for (const question of questions) {
    const answer = answers[question.id];
    if (answer === undefined) continue;
    const mode = question.presentation?.responseMode;
    if (mode ? typeof answer !== "string" : typeof answer !== "number" || answer >= question.options.length) {
      delete answers[question.id];
    }
  }
}

export async function saveAttemptProgress(
  input: AttemptUpdateInput,
  startReading = false,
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

  if (attempt.expiresAt.toISOString() !== input.expiresAt) {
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
  const transition = startReading && paper ? startReadingAfterReview(paper, attempt.startedAt.getTime(), now.getTime()) : null;
  if (startReading && !transition) throw new Error("This attempt has no listening review period.");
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
  removeInvalidQuestionAnswers(sanitized.selectedAnswers, questions);
  const score = scoreExamAttempt(questions, sanitized.selectedAnswers);

  const updated = await prismadb.examAttempt.updateMany({
    where: {
      id: attempt.id,
      userId,
      status: ExamAttemptStatus.IN_PROGRESS,
      progressRevision: attempt.progressRevision < input.progressRevision ? attempt.progressRevision : -1,
      expiresAt: { equals: attempt.expiresAt, gt: now },
    },
    data: {
      ...(transition ? {
        questionSnapshot: { ...(attempt.questionSnapshot as object), paper: transition.paper },
        durationSeconds: attempt.durationSeconds - transition.skippedSeconds,
        expiresAt: new Date(attempt.expiresAt.getTime() - transition.skippedSeconds * 1000),
      } : {}),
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

  if (attempt.expiresAt.toISOString() !== input.expiresAt) {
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
  removeInvalidQuestionAnswers(sanitized.selectedAnswers, questions);
  const score = scoreExamAttempt(questions, sanitized.selectedAnswers);

  const updated = await prismadb.examAttempt.updateMany({
    where: {
      id: attempt.id,
      userId,
      status: ExamAttemptStatus.IN_PROGRESS,
      progressRevision: attempt.progressRevision < input.progressRevision ? attempt.progressRevision : -1,
      expiresAt: { equals: attempt.expiresAt, gt: now },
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

export async function resetAttemptForDevelopment(input: {
  attemptId: string;
  expectedExpiresAt: string;
}) {
  if (process.env.NODE_ENV !== "development") {
    throw new Error("Exam reset is available only in development.");
  }

  const userId = await requireUserId();
  const expectedExpiresAt = new Date(input.expectedExpiresAt);
  if (
    !Number.isFinite(expectedExpiresAt.getTime()) ||
    expectedExpiresAt.toISOString() !== input.expectedExpiresAt
  ) {
    throw new Error("This attempt has changed. Refresh the page and try again.");
  }

  const attempt = await prismadb.examAttempt.findFirst({
    where: { id: input.attemptId, userId },
    select: {
      id: true,
      examId: true,
      durationSeconds: true,
      expiresAt: true,
      progressRevision: true,
      status: true,
    },
  });
  if (!attempt) throw new Error("Exam attempt not found.");
  if (attempt.status !== ExamAttemptStatus.IN_PROGRESS) {
    throw new Error("Only an active exam can be reset.");
  }
  if (attempt.expiresAt.getTime() !== expectedExpiresAt.getTime()) {
    throw new Error("This attempt has changed. Refresh the page and try again.");
  }
  if (!(await canAccessLearningLibrary(userId))) {
    throw new Error("You no longer have access to this exam.");
  }

  let expectedRevision = attempt.progressRevision;
  for (let retry = 0; retry < 4; retry += 1) {
    if (expectedRevision >= 2_147_483_647) {
      throw new Error("This attempt cannot be reset. Start a new attempt instead.");
    }
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + attempt.durationSeconds * 1000);
    const updated = await prismadb.examAttempt.updateMany({
      where: {
        id: attempt.id,
        userId,
        status: ExamAttemptStatus.IN_PROGRESS,
        progressRevision: expectedRevision,
        expiresAt: expectedExpiresAt,
      },
      data: {
        answers: {},
        currentQuestionIndex: 0,
        incorrectCount: 0,
        progressRevision: expectedRevision + 1,
        reviewQuestionIds: [],
        score: 0,
        startedAt,
        expiresAt,
        submittedAt: null,
      },
    });
    if (updated.count === 1) {
      return { expiresAt: expiresAt.toISOString(), progressRevision: expectedRevision + 1 };
    }

    const latest = await prismadb.examAttempt.findFirst({
      where: { id: attempt.id, userId },
      select: { status: true, progressRevision: true, expiresAt: true },
    });
    if (!latest || latest.status !== ExamAttemptStatus.IN_PROGRESS) {
      throw new Error("This attempt is no longer active. Refresh the page.");
    }
    if (latest.expiresAt.getTime() !== expectedExpiresAt.getTime()) {
      throw new Error("This attempt has already been reset. Refresh the page.");
    }
    expectedRevision = latest.progressRevision;
  }

  throw new Error("The attempt kept changing. Refresh the page and try again.");
}
