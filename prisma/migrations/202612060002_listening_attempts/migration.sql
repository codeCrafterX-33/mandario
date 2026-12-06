CREATE TABLE "listening_attempts" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "episodeId" TEXT NOT NULL,
  "contentVersion" TEXT NOT NULL,
  "firstAnswers" INTEGER[] NOT NULL DEFAULT ARRAY[]::INTEGER[],
  "nextQuestion" INTEGER NOT NULL DEFAULT 0,
  "correctCount" INTEGER NOT NULL DEFAULT 0,
  "questionCount" INTEGER NOT NULL,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "listening_attempts_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "listening_attempts_progress_check" CHECK (
    "questionCount" > 0 AND cardinality("firstAnswers") <= "questionCount" AND
    "nextQuestion" >= 0 AND "nextQuestion" <= cardinality("firstAnswers") AND
    "correctCount" >= 0 AND "correctCount" <= cardinality("firstAnswers") AND
    ("completedAt" IS NULL OR "nextQuestion" = "questionCount")
  ),
  CONSTRAINT "listening_attempts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "listening_attempts_userId_episodeId_createdAt_idx" ON "listening_attempts" ("userId", "episodeId", "createdAt");
CREATE INDEX "listening_attempts_userId_completedAt_idx" ON "listening_attempts" ("userId", "completedAt");
