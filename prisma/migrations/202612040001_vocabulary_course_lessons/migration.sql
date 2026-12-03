-- AlterTable
ALTER TABLE "vocabulary_items"
ADD COLUMN "trackId" TEXT,
ADD COLUMN "lessonNumber" INTEGER,
ADD COLUMN "lessonSlug" TEXT,
ADD COLUMN "orderIndex" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "vocabulary_items_trackId_lessonNumber_idx" ON "vocabulary_items"("trackId", "lessonNumber");
