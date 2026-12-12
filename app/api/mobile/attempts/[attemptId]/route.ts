import { ExamAttemptStatus } from "@/generated/prisma/enums";
import {
  getAttemptAnswers,
  normalizeAttemptState,
  type DatabaseAttemptState,
} from "@/lib/exam-attempt";
import { finalizeExpiredAttempt } from "@/lib/exam-finalization";
import {
  getSnapshotQuestions,
  resolveAttemptQuestions,
} from "@/lib/exam-question-snapshot";
import { learnerExamQuestion, storedQuestionSelect, validateExamAnswers } from "@/lib/exam-questions";
import { scoreExamAttempt } from "@/lib/exam-scoring";
import {
  canEditPaperSection,
  getPaperPhase,
  snapshotPaperConfig,
  startReadingAfterReview,
} from "@/lib/hsk-paper";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";
import {
  assertSameOrigin,
  readBoundedJson,
  RequestValidationError,
} from "@/lib/request-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type AttemptPatchPayload = Pick<
  DatabaseAttemptState,
  | "currentQuestionIndex"
  | "expiresAt"
  | "reviewQuestionIds"
  | "selectedAnswers"
> & { baseRevision: number; startReading?: boolean };

async function loadOwnedAttempt(attemptId: string, userId: string) {
  const attempt = await prismadb.examAttempt.findFirst({
    where: { id: attemptId, userId },
    select: {
      id: true,
      questionSnapshot: true,
      startedAt: true,
      durationSeconds: true,
      answers: true,
      currentQuestionIndex: true,
      reviewQuestionIds: true,
      expiresAt: true,
      progressRevision: true,
      status: true,
      exam: {
        select: {
          id: true,
          slug: true,
          title: true,
          allowPinyinToggle: true,
          hskLevel: true,
        },
      },
    },
  });
  if (!attempt) {
    throw new RequestValidationError("Exam attempt not found.", 404);
  }
  const questions =
    getSnapshotQuestions(attempt.questionSnapshot) ??
    (await prismadb.question.findMany({
      where: { examId: attempt.exam.id },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: storedQuestionSelect,
    }));
  return { ...attempt, exam: { ...attempt.exam, questions } };
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  try {
    const userId = await requireMobileUserId();
    const { attemptId } = await params;
    const attempt = await loadOwnedAttempt(attemptId, userId);
    const questions = resolveAttemptQuestions(
      attempt.questionSnapshot,
      attempt.exam.questions,
    );
    const paper = snapshotPaperConfig(attempt.questionSnapshot);

    const startedAt = attempt.startedAt.getTime();
    const paperPhases = paper ? [0, paper.listeningSeconds, paper.listeningSeconds + paper.transferSeconds,
      paper.listeningSeconds + paper.transferSeconds + paper.readingSeconds]
      .map((offset) => startedAt + offset * 1000)
      .filter((time, index, times) => (index === 0 || time !== times[index - 1]) && time < attempt.expiresAt.getTime())
      .map((time) => {
        const phase = getPaperPhase(paper, startedAt, time);
        return {
          name: phase.phase,
          endsAt: time + phase.secondsLeft * 1000,
          editable: [...new Set(questions.map((q) => q.section))]
            .filter((section) => canEditPaperSection(section, paper, startedAt, time)),
        };
      }) : null;

    const status = attempt.status === ExamAttemptStatus.IN_PROGRESS && attempt.expiresAt.getTime() <= Date.now()
      ? (await finalizeExpiredAttempt(attempt.id, userId)).status
      : attempt.status;
    return mobileJson({
      attemptId: attempt.id,
      serverNow: Date.now(),
      status,
      exam: {
        id: attempt.exam.id,
        slug: attempt.exam.slug,
        title: attempt.exam.title,
        allowPinyinToggle: attempt.exam.allowPinyinToggle,
        hskLevel: attempt.exam.hskLevel,
      },
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: attempt.expiresAt.toISOString(),
      durationSeconds: attempt.durationSeconds,
      progressRevision: attempt.progressRevision,
      currentQuestionIndex: attempt.currentQuestionIndex,
      reviewQuestionIds: attempt.reviewQuestionIds,
      selectedAnswers: getAttemptAnswers(attempt.answers),
      paper,
      paperPhases,
      questions: questions.map(learnerExamQuestion),
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load exam attempt.");
  }
}

async function mutateAttempt(
  request: Request,
  attemptId: string,
  submit: boolean,
) {
  assertSameOrigin(request);
  const userId = await requireMobileUserId();
  const body = (await readBoundedJson(request, 256_000)) as AttemptPatchPayload;
  // Older clients incremented an edit counter even when the server rejected a
  // write. It cannot be used to infer the revision that they actually read.
  if (body && typeof body === "object" && !("baseRevision" in body) && "progressRevision" in body) {
    throw new RequestValidationError("Update Mandario and reopen this exam before saving.", 409);
  }
  if (
    !body ||
    typeof body !== "object" ||
    !Number.isInteger(body.baseRevision) ||
    body.baseRevision < 0 ||
    body.baseRevision >= 2_147_483_647 ||
    !body.selectedAnswers ||
    typeof body.selectedAnswers !== "object" ||
    Array.isArray(body.selectedAnswers) ||
    !Number.isFinite(body.currentQuestionIndex) ||
    !Array.isArray(body.reviewQuestionIds) ||
    (body.startReading !== undefined && typeof body.startReading !== "boolean") ||
    typeof body.expiresAt !== "string"
  ) {
    throw new RequestValidationError("Invalid attempt progress.", 400);
  }

  const attempt = await loadOwnedAttempt(attemptId, userId);
  const now = new Date();
  if (attempt.status === ExamAttemptStatus.IN_PROGRESS && attempt.expiresAt <= now) {
    return mobileJson(await finalizeExpiredAttempt(attempt.id, userId));
  }
  if (
    attempt.status !== ExamAttemptStatus.IN_PROGRESS ||
    attempt.progressRevision !== body.baseRevision ||
    attempt.expiresAt.toISOString() !== body.expiresAt
  ) {
    return mobileJson({
      attemptId: attempt.id,
      status: attempt.status,
      progressRevision: attempt.progressRevision,
      savedState: { selectedAnswers: getAttemptAnswers(attempt.answers), currentQuestionIndex: attempt.currentQuestionIndex, reviewQuestionIds: attempt.reviewQuestionIds },
    accepted: false,
    });
  }

  const questions = resolveAttemptQuestions(
    attempt.questionSnapshot,
    attempt.exam.questions,
  );
  const state = normalizeAttemptState(body);
  const questionIds = new Set(questions.map(({ id }) => id));
  const sanitizedAnswers: Record<number, number | string> = Object.fromEntries(
    Object.entries(state.selectedAnswers).filter(([qId]) => {
      const n = Number(qId);
      return questionIds.has(n);
    }),
  );

  const paper = snapshotPaperConfig(attempt.questionSnapshot);
  const transition =
    !submit && body.startReading && paper
      ? startReadingAfterReview(paper, attempt.startedAt.getTime(), now.getTime())
      : null;

  const rejectedQuestionIds = validateExamAnswers(
    sanitizedAnswers, getAttemptAnswers(attempt.answers), questions, paper, attempt.startedAt, now,
  );
  const final = submit && rejectedQuestionIds.length === 0;
  const savedState = {
    selectedAnswers: sanitizedAnswers,
    currentQuestionIndex: Math.min(state.currentQuestionIndex, Math.max(questions.length - 1, 0)),
    reviewQuestionIds: state.reviewQuestionIds.filter(id => questionIds.has(id)),
  };
  const score = scoreExamAttempt(questions, sanitizedAnswers);

  const nextRevision = body.baseRevision + 1;
  const updated = await prismadb.examAttempt.updateMany({
    where: {
      id: attempt.id,
      userId,
      status: ExamAttemptStatus.IN_PROGRESS,
      progressRevision: body.baseRevision,
      expiresAt: { equals: attempt.expiresAt, gt: now },
    },
    data: {
      ...(transition
        ? {
            questionSnapshot: {
              ...(attempt.questionSnapshot as object),
              paper: transition.paper,
            },
            durationSeconds: attempt.durationSeconds - transition.skippedSeconds,
            expiresAt: new Date(
              attempt.expiresAt.getTime() - transition.skippedSeconds * 1000,
            ),
          }
        : {}),
      answers: sanitizedAnswers,
      currentQuestionIndex: savedState.currentQuestionIndex,
      progressRevision: nextRevision,
      reviewQuestionIds: savedState.reviewQuestionIds,
      score: score.percentage,
      correctCount: score.correctCount,
      incorrectCount: score.incorrectCount,
      ...(final
        ? { status: ExamAttemptStatus.SUBMITTED, submittedAt: now }
        : {}),
    },
  });

  if (updated.count === 1) {
    return mobileJson({
      attemptId: attempt.id,
      status: final
        ? ExamAttemptStatus.SUBMITTED
        : ExamAttemptStatus.IN_PROGRESS,
      progressRevision: nextRevision,
      accepted: true, savedState, rejectedQuestionIds,
    });
  }

  const latest = await prismadb.examAttempt.findFirst({
    where: { id: attempt.id, userId },
    select: { status: true, progressRevision: true, expiresAt: true, answers: true, currentQuestionIndex: true, reviewQuestionIds: true },
  });
  if (!latest) {
    throw new RequestValidationError("Exam attempt not found.", 404);
  }
  if (
    latest.status === ExamAttemptStatus.IN_PROGRESS &&
    latest.expiresAt <= new Date()
  ) {
    return mobileJson(await finalizeExpiredAttempt(attempt.id, userId));
  }
  return mobileJson({
    attemptId: attempt.id,
    status: latest.status,
    progressRevision: latest.progressRevision,
    savedState: { selectedAnswers: getAttemptAnswers(latest.answers), currentQuestionIndex: latest.currentQuestionIndex, reviewQuestionIds: latest.reviewQuestionIds },
    accepted: false,
  });
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  try {
    const { attemptId } = await params;
    return await mutateAttempt(request, attemptId, false);
  } catch (error) {
    return mobileErrorResponse(error, "Could not save exam progress.");
  }
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> },
) {
  try {
    const { attemptId } = await params;
    return await mutateAttempt(request, attemptId, true);
  } catch (error) {
    return mobileErrorResponse(error, "Could not submit exam.");
  }
}
