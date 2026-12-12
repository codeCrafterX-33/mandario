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

export function summarizeHskLearningPath(
  exams: Array<{ id: string; slug: string; hskLevel: number | null; examType: string }>,
  attempts: Array<Pick<LearnerAttempt, "examId" | "status">>,
) {
  const attempted = new Set(attempts.map(({ examId }) => examId));
  const completed = new Set(attempts.filter(({ status }) => status !== "IN_PROGRESS").map(({ examId }) => examId));
  return Array.from({ length: 6 }, (_, index) => {
    const level = index + 1;
    const papers = exams.filter((exam) => exam.examType === "HSK_MOCK" && exam.hskLevel === level);
    return {
      level,
      total: papers.length,
      completed: papers.filter(({ id }) => completed.has(id)).length,
      nextSlug: papers.find(({ id }) => !attempted.has(id))?.slug ?? null,
    };
  });
}
