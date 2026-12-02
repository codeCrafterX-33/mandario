export type ExamCardProgress =
  | { status: "active"; attemptId: string }
  | { status: "expired"; attemptId: string }
  | { status: "completed"; attemptId: string; score: number };

// Attempts arrive newest first. An unfinished attempt takes priority over history.
export function getExamCardProgress(attempts: readonly {
  id: string; status: string; score: unknown; expiresAt: Date;
}[], now: Date): ExamCardProgress | undefined {
  const unfinished = attempts.find(attempt => attempt.status === "IN_PROGRESS");
  if (unfinished) return {
    status: unfinished.expiresAt > now ? "active" : "expired",
    attemptId: unfinished.id,
  };
  const latest = attempts[0];
  return latest ? { status: "completed", attemptId: latest.id, score: Number(latest.score) } : undefined;
}
