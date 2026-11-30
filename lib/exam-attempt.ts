export type AttemptStatus = "IN_PROGRESS" | "SUBMITTED" | "AUTO_SUBMITTED";

export type DatabaseAttemptState = {
  id: string;
  currentQuestionIndex: number;
  progressRevision: number;
  selectedAnswers: Record<number, number>;
  reviewQuestionIds: number[];
  expiresAt: string;
  status: AttemptStatus;
};

type AttemptStateInput = Omit<
  DatabaseAttemptState,
  "id" | "expiresAt" | "progressRevision" | "status"
>;

function isAnswerRecord(value: unknown): value is Record<number, number> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return false;
  }

  return Object.entries(value).every(([questionId, answerIndex]) => {
    return (
      Number.isInteger(Number(questionId)) &&
      typeof answerIndex === "number" &&
      Number.isInteger(answerIndex) &&
      answerIndex >= 0 &&
      answerIndex <= 5
    );
  });
}

export function getAttemptAnswers(value: unknown): Record<number, number> {
  return isAnswerRecord(value) ? value : {};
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
