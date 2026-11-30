export type LearnerAttempt = {
  id: string;
  examId: string;
  status: string;
  score: number;
  expiresAt: Date;
};

export function summarizeLearnerProgress(attempts: LearnerAttempt[], now = new Date()) {
  const completed = attempts.filter((attempt) => attempt.status !== "IN_PROGRESS");
  const active = attempts.filter(
    (attempt) => attempt.status === "IN_PROGRESS" && attempt.expiresAt > now,
  );
  const expired = attempts.filter(
    (attempt) => attempt.status === "IN_PROGRESS" && attempt.expiresAt <= now,
  );
  return {
    completed: completed.length,
    active: active.length,
    expired: expired.length,
    averageScore: completed.length
      ? completed.reduce((total, attempt) => total + attempt.score, 0) / completed.length
      : null,
    bestScore: completed.length
      ? Math.max(...completed.map((attempt) => attempt.score))
      : null,
  };
}
