export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED";
export type AttemptAnswer = number | string;

export type DatabaseAttemptState = {
  id: string;
  currentQuestionIndex: number;
  progressRevision: number;
  selectedAnswers: Record<number, AttemptAnswer>;
  reviewQuestionIds: number[];
  expiresAt: string;
  status: AttemptStatus;
};

type AttemptStateInput = Omit<
  DatabaseAttemptState,
  "id" | "expiresAt" | "progressRevision" | "status"
>;

export function isAttemptAnswer(value: unknown): value is AttemptAnswer {
  return typeof value === "number"
    ? Number.isInteger(value) && value >= 0 && value <= 5
    : typeof value === "string" && value.length > 0 && value.length <= 2_000 && value.trim().length > 0;
}

export function getAttemptAnswers(value: unknown): Record<number, AttemptAnswer> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([questionId, answer]) =>
      Number.isInteger(Number(questionId)) && Number(questionId) > 0 && isAttemptAnswer(answer),
    ),
  ) as Record<number, AttemptAnswer>;
}

export function normalizeAttemptState({
  currentQuestionIndex,
  reviewQuestionIds,
  selectedAnswers,
}: AttemptStateInput): AttemptStateInput {
  const safeCurrentQuestionIndex = Math.max(0, Math.floor(currentQuestionIndex));
  const safeReviewQuestionIds = Array.from(
    new Set(
      reviewQuestionIds.filter(
        (questionId) => Number.isInteger(questionId) && questionId > 0,
      ),
    ),
  );

  return {
    currentQuestionIndex: safeCurrentQuestionIndex,
    reviewQuestionIds: safeReviewQuestionIds,
    selectedAnswers: getAttemptAnswers(selectedAnswers),
  };
}

/** The answer sheet as accepted by the server (never a question/answer key). */
export type ExamSheet = Pick<DatabaseAttemptState, "currentQuestionIndex" | "selectedAnswers" | "reviewQuestionIds">;
export type AttemptWriteResult = {
  attemptId: string;
  status: AttemptStatus;
  progressRevision: number;
  accepted: boolean;
  expiresAt?: string;
  savedState?: ExamSheet;
  rejectedQuestionIds?: number[];
};
