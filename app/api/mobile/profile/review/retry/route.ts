import { completedExamPractice, loadRetrySet } from "@/lib/completed-exam-practice";
import type { AttemptAnswer } from "@/lib/exam-attempt";
import { canRetryQuestion, RETRY_DELAY_MS } from "@/lib/exam-review-practice";
import { scoreExamAttempt } from "@/lib/exam-scoring";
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

export async function GET(request: Request) {
  try {
    const userId = await requireMobileUserId();
    const attemptId = new URL(request.url).searchParams.get("attemptId") ?? undefined;
    if (attemptId && attemptId.length > 160) throw new RequestValidationError("Invalid attempt.", 400);
    const questions = await loadRetrySet(userId, attemptId);
    return mobileJson({ questions });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load review practice.");
  }
}

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireMobileUserId();
    const body = (await readBoundedJson(request)) as {
      action?: unknown;
      attemptId?: unknown;
      questionId?: unknown;
      answer?: unknown;
      dueAt?: unknown;
    } | null;

    if (
      !body ||
      typeof body.attemptId !== "string" ||
      !body.attemptId ||
      body.attemptId.length > 160 ||
      typeof body.questionId !== "string" ||
      !body.questionId ||
      body.questionId.length > 160
    ) {
      throw new RequestValidationError("Invalid review payload.", 400);
    }

    const [attempt] = await completedExamPractice(
      userId,
      { id: body.attemptId },
      { take: 1 },
    );
    const question = attempt?.review.questions.find(
      (q) => q.databaseId === body.questionId,
    );
    if (!attempt || !question) {
      throw new RequestValidationError("Question not found.", 404);
    }

    if (body.action === "markWritingReviewed") {
      if (question.section !== "WRITING" || question.status !== "review") {
        throw new RequestValidationError(
          "Question is not eligible for writing review.",
          400,
        );
      }
      await prismadb.examQuestionPractice.createMany({
        data: [{ attemptId: body.attemptId, questionId: body.questionId }],
        skipDuplicates: true,
      });
      return mobileJson({ saved: true });
    }

    if (!canRetryQuestion(question, attempt.flags)) {
      throw new RequestValidationError("Question cannot be retried.", 400);
    }

    const answer = body.answer as AttemptAnswer;
    const dueAt =
      body.dueAt === null || body.dueAt === undefined ? null : body.dueAt;
    const valid =
      question.presentation?.responseMode === "TEXT_EXACT"
        ? typeof answer === "string" &&
          answer.trim().length > 0 &&
          answer.length <= 500
        : typeof answer === "number" &&
          Number.isInteger(answer) &&
          answer >= 0 &&
          answer < question.options.length;

    if (
      !valid ||
      (dueAt !== null &&
        (typeof dueAt !== "string" ||
          dueAt.length > 30 ||
          !Number.isFinite(Date.parse(dueAt))))
    ) {
      throw new RequestValidationError("Invalid answer.", 400);
    }

    const correct =
      scoreExamAttempt([question], { [question.id]: answer }).correctCount ===
      1;
    const now = new Date();
    const nextReviewAt = correct
      ? null
      : new Date(now.getTime() + RETRY_DELAY_MS);

    const state = await prismadb.$transaction(async (tx) => {
      if (dueAt === null) {
        await tx.examQuestionPractice.createMany({
          data: [
            {
              attemptId: body.attemptId as string,
              questionId: body.questionId as string,
              nextReviewAt,
            },
          ],
          skipDuplicates: true,
        });
      } else {
        await tx.examQuestionPractice.updateMany({
          where: {
            attemptId: body.attemptId as string,
            questionId: body.questionId as string,
            nextReviewAt: { equals: new Date(dueAt), lte: now },
          },
          data: { nextReviewAt },
        });
      }
      return tx.examQuestionPractice.findUnique({
        where: {
          attemptId_questionId: {
            attemptId: body.attemptId as string,
            questionId: body.questionId as string,
          },
        },
      });
    });

    if (!state) {
      throw new RequestValidationError("Could not save retry.", 409);
    }

    return mobileJson({
      correct: state.nextReviewAt === null,
      nextReviewAt: state.nextReviewAt?.toISOString() ?? null,
      correctAnswer: question.options[question.correctAnswer],
      explanation: question.explanation,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not submit review retry.");
  }
}
