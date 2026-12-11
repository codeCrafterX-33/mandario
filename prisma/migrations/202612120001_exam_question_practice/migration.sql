CREATE TABLE "exam_question_practice" (
    "attemptId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "nextReviewAt" TIMESTAMP(3),
    CONSTRAINT "exam_question_practice_pkey" PRIMARY KEY ("attemptId", "questionId"),
    CONSTRAINT "exam_question_practice_attemptId_fkey" FOREIGN KEY ("attemptId")
        REFERENCES "exam_attempts"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "exam_question_practice_nextReviewAt_idx" ON "exam_question_practice"("nextReviewAt");
