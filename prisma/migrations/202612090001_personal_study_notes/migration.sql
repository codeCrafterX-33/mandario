BEGIN;
CREATE TABLE "personal_study_notes" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "content" TEXT NOT NULL,
  "lessonSlug" TEXT,
  "revision" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "personal_study_notes_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "personal_study_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "personal_study_notes_userId_updatedAt_idx" ON "personal_study_notes"("userId", "updatedAt");
COMMIT;
-- Roll back the application first. Preserve/export any notes before removing this additive table.
