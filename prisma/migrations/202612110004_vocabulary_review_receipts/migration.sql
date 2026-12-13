BEGIN;
ALTER TABLE "vocabulary_items" ADD COLUMN "archivedAt" TIMESTAMP(3);
-- End a vocabulary item's lifecycle without cascading through learners' answer history.
ALTER TABLE "vocabulary_progress" DROP CONSTRAINT "vocabulary_progress_vocabularyId_fkey",
  ADD CONSTRAINT "vocabulary_progress_vocabularyId_fkey" FOREIGN KEY ("vocabularyId")
  REFERENCES "vocabulary_items" ("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE TABLE "vocabulary_review_receipts" (
  "userId" TEXT NOT NULL, "operationId" UUID NOT NULL, "vocabularyId" TEXT NOT NULL,
  "correct" BOOLEAN NOT NULL, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "vocabulary_review_receipts_pkey" PRIMARY KEY ("userId","operationId"),
  CONSTRAINT "vocabulary_review_receipts_userId_fkey" FOREIGN KEY ("userId")
    REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "vocabulary_review_receipts_vocabularyId_fkey" FOREIGN KEY ("vocabularyId")
    REFERENCES "vocabulary_items" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE INDEX "vocabulary_review_receipts_vocabularyId_idx" ON "vocabulary_review_receipts" ("vocabularyId");
COMMIT;
