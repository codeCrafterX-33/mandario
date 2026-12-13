import assert from "node:assert/strict";
import test from "node:test";
import { summarizeHskLearningPath, summarizeLearnerProgress } from "../lib/learner-dashboard";

test("dashboard averages completed results and separates active and expired attempts", () => {
  const now = new Date("2026-11-30T00:00:00Z");
  const attempt = (id: string, status: string, score: number, expiresAt: string) =>
    ({ id, examId: id, status, score, expiresAt: new Date(expiresAt) });
  const progress = summarizeLearnerProgress([
    attempt("1", "SUBMITTED", 80, "2026-11-29T00:00:00Z"),
    attempt("2", "AUTO_SUBMITTED", 40, "2026-11-29T00:00:00Z"),
    attempt("3", "IN_PROGRESS", 100, "2026-12-01T00:00:00Z"),
    attempt("4", "IN_PROGRESS", 0, "2026-11-30T00:00:00Z"),
  ], now);
  assert.deepEqual(progress, { completed: 2, active: 1, expired: 1, averageScore: 60, bestScore: 80 });
  assert.deepEqual(summarizeLearnerProgress([], now), {
    completed: 0, active: 0, expired: 0, averageScore: null, bestScore: null,
  });
});

test("HSK learning path counts distinct completed papers and suggests the next untouched mock", () => {
  const exams = ["completed", "active", "next"].map((id) => ({ id, slug: id, hskLevel: 1, examType: "HSK_MOCK" }));
  const path = summarizeHskLearningPath([...exams, { id: "quiz", slug: "quiz", hskLevel: 1, examType: "QUIZ" }], [
    { examId: "completed", status: "SUBMITTED" },
    { examId: "completed", status: "AUTO_SUBMITTED" },
    { examId: "active", status: "IN_PROGRESS" },
  ]);
  assert.deepEqual(path[0], { level: 1, total: 3, completed: 1, nextSlug: "next" });
  assert.equal(path.length, 6);
});
