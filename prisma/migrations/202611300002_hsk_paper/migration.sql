-- Additive only: existing exams and snapshots retain their current behavior.
ALTER TYPE "AnswerOption" ADD VALUE IF NOT EXISTS 'F';
ALTER TABLE "exams" ADD COLUMN "paperConfig" JSONB;
ALTER TABLE "questions" ADD COLUMN "optionF" TEXT NOT NULL DEFAULT '', ADD COLUMN "presentation" JSONB;
