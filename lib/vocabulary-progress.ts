import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@/generated/prisma/client";

export type VocabularyProgressRecord = {
  id: string;
  userId: string;
  vocabularyId: string;
  masteryLevel: number;
  correctCount: number;
  incorrectCount: number;
  nextReviewAt: Date | null;
  updatedAt: Date;
};

export const REVIEW_INTERVAL_MINUTES_ON_MISS = 10;
export const REVIEW_INTERVAL_DAYS_BY_MASTERY: Record<number, number> = {
  1: 1,
  2: 3,
  3: 7,
  4: 14,
  5: 30,
};

/**
 * Computes the next mastery level and suggested nextReviewAt timestamp.
 * Note: persisting nextReviewAt stores scheduling metadata only; it does not
 * implement a full due-review queue or review workflow in the UI yet.
 */
export function computeNextVocabularyReview(
  currentMasteryLevel: number,
  correct: boolean,
  now = new Date(),
): { masteryLevel: number; nextReviewAt: Date } {
  const masteryLevel = correct
    ? Math.min(Math.max(currentMasteryLevel, 0) + 1, 5)
    : 0;

  if (masteryLevel === 0) {
    return {
      masteryLevel,
      nextReviewAt: new Date(now.getTime() + REVIEW_INTERVAL_MINUTES_ON_MISS * 60 * 1000),
    };
  }

  const days = REVIEW_INTERVAL_DAYS_BY_MASTERY[masteryLevel] ?? 30;
  return {
    masteryLevel,
    nextReviewAt: new Date(now.getTime() + days * 24 * 60 * 60 * 1000),
  };
}

/**
 * Atomically upserts VocabularyProgress in a single PostgreSQL INSERT ... ON CONFLICT DO UPDATE
 * statement so concurrent answers for the same (userId, vocabularyId) never overwrite each other's
 * counters, masteryLevel, or nextReviewAt timestamp.
 */
export async function recordVocabularyProgressAtomic(
  db: Pick<PrismaClient, "$queryRaw">,
  params: { userId: string; vocabularyId: string; correct: boolean },
): Promise<VocabularyProgressRecord> {
  const id = randomUUID();

  const rows = params.correct
    ? await db.$queryRaw<VocabularyProgressRecord[]>`
        INSERT INTO "vocabulary_progress" (
          "id",
          "userId",
          "vocabularyId",
          "masteryLevel",
          "correctCount",
          "incorrectCount",
          "nextReviewAt",
          "updatedAt"
        )
        VALUES (
          ${id},
          ${params.userId},
          ${params.vocabularyId},
          1,
          1,
          0,
          NOW() + INTERVAL '1 day',
          NOW()
        )
        ON CONFLICT ("userId", "vocabularyId")
        DO UPDATE SET
          "masteryLevel" = LEAST("vocabulary_progress"."masteryLevel" + 1, 5),
          "correctCount" = "vocabulary_progress"."correctCount" + 1,
          "nextReviewAt" = NOW() + (
            CASE LEAST("vocabulary_progress"."masteryLevel" + 1, 5)
              WHEN 1 THEN INTERVAL '1 day'
              WHEN 2 THEN INTERVAL '3 days'
              WHEN 3 THEN INTERVAL '7 days'
              WHEN 4 THEN INTERVAL '14 days'
              ELSE INTERVAL '30 days'
            END
          ),
          "updatedAt" = NOW()
        RETURNING
          "id",
          "userId",
          "vocabularyId",
          "masteryLevel",
          "correctCount",
          "incorrectCount",
          "nextReviewAt",
          "updatedAt"
      `
    : await db.$queryRaw<VocabularyProgressRecord[]>`
        INSERT INTO "vocabulary_progress" (
          "id",
          "userId",
          "vocabularyId",
          "masteryLevel",
          "correctCount",
          "incorrectCount",
          "nextReviewAt",
          "updatedAt"
        )
        VALUES (
          ${id},
          ${params.userId},
          ${params.vocabularyId},
          0,
          0,
          1,
          NOW() + INTERVAL '10 minutes',
          NOW()
        )
        ON CONFLICT ("userId", "vocabularyId")
        DO UPDATE SET
          "masteryLevel" = 0,
          "incorrectCount" = "vocabulary_progress"."incorrectCount" + 1,
          "nextReviewAt" = NOW() + INTERVAL '10 minutes',
          "updatedAt" = NOW()
        RETURNING
          "id",
          "userId",
          "vocabularyId",
          "masteryLevel",
          "correctCount",
          "incorrectCount",
          "nextReviewAt",
          "updatedAt"
      `;

  const progress = rows[0];
  if (!progress) {
    throw new Error("Failed to record vocabulary progress.");
  }

  return progress;
}
