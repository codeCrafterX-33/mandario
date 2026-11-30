import assert from "node:assert/strict";
import test from "node:test";
import {
  computeNextVocabularyReview,
  recordVocabularyProgressAtomic,
  type VocabularyProgressRecord,
} from "../lib/vocabulary-progress";

test("computeNextVocabularyReview caps mastery at 5 and resets on incorrect answer", () => {
  const now = new Date("2026-01-01T00:00:00.000Z");

  const first = computeNextVocabularyReview(0, true, now);
  assert.equal(first.masteryLevel, 1);
  assert.equal(first.nextReviewAt.toISOString(), "2026-01-02T00:00:00.000Z");

  const capped = computeNextVocabularyReview(5, true, now);
  assert.equal(capped.masteryLevel, 5);
  assert.equal(capped.nextReviewAt.toISOString(), "2026-01-31T00:00:00.000Z");

  const missed = computeNextVocabularyReview(4, false, now);
  assert.equal(missed.masteryLevel, 0);
  assert.equal(missed.nextReviewAt.toISOString(), "2026-01-01T00:10:00.000Z");
});

test("recordVocabularyProgressAtomic uses a single ON CONFLICT upsert statement", async () => {
  const queries: string[] = [];
  const rows = new Map<string, VocabularyProgressRecord>();

  const mockDb = {
    async $queryRaw<T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T> {
      const sql = strings.join("?");
      queries.push(sql);

      const isCorrectSql = sql.includes(`"masteryLevel" + 1`);
      const [id, userId, vocabularyId] = values as [string, string, string];
      const key = `${userId}:${vocabularyId}`;
      const existing = rows.get(key);
      const next = computeNextVocabularyReview(existing?.masteryLevel ?? 0, isCorrectSql);

      const record: VocabularyProgressRecord = existing
        ? {
            ...existing,
            masteryLevel: next.masteryLevel,
            correctCount: existing.correctCount + (isCorrectSql ? 1 : 0),
            incorrectCount: existing.incorrectCount + (isCorrectSql ? 0 : 1),
            nextReviewAt: next.nextReviewAt,
            updatedAt: new Date(),
          }
        : {
            id,
            userId,
            vocabularyId,
            masteryLevel: next.masteryLevel,
            correctCount: isCorrectSql ? 1 : 0,
            incorrectCount: isCorrectSql ? 0 : 1,
            nextReviewAt: next.nextReviewAt,
            updatedAt: new Date(),
          };

      rows.set(key, record);
      return [record] as T;
    },
  };

  await Promise.all([
    recordVocabularyProgressAtomic(mockDb as never, {
      userId: "user_1",
      vocabularyId: "vocab_1",
      correct: true,
    }),
    recordVocabularyProgressAtomic(mockDb as never, {
      userId: "user_1",
      vocabularyId: "vocab_1",
      correct: true,
    }),
  ]);

  assert.equal(queries.length, 2);
  assert.ok(queries.every((q) => q.includes('ON CONFLICT ("userId", "vocabularyId")')));
  const finalRow = rows.get("user_1:vocab_1")!;
  assert.equal(finalRow.masteryLevel, 2);
  assert.equal(finalRow.correctCount, 2);
  assert.equal(finalRow.incorrectCount, 0);
  assert.ok(finalRow.nextReviewAt instanceof Date);
});
