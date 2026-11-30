-- Preserve completed attempts; allow only one active attempt per learner and exam.
CREATE UNIQUE INDEX "exam_attempts_one_active_per_exam" ON "exam_attempts" ("userId", "examId") WHERE "status" = 'IN_PROGRESS';
CREATE INDEX "exam_attempts_userId_examId_createdAt_idx" ON "exam_attempts" ("userId", "examId", "createdAt");
DROP INDEX "exam_attempts_userId_examId_key";
