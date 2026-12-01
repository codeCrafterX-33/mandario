export type SubmissionSummary = {
  totalQuestions: number;
  answeredCount: number;
  unansweredCount: number;
  hasUnanswered: boolean;
};

export function getSubmissionSummary(
  totalQuestions: number,
  selectedAnswers: Record<number, number | string>,
): SubmissionSummary {
  const answeredCount = Object.keys(selectedAnswers).length;
  const unansweredCount = Math.max(totalQuestions - answeredCount, 0);

  return {
    totalQuestions,
    answeredCount,
    unansweredCount,
    hasUnanswered: unansweredCount > 0,
  };
}
