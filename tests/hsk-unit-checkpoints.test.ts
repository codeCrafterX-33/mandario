import assert from "node:assert/strict";
import test from "node:test";
import { QuestionSection } from "../generated/prisma/enums";
import {
  findHskUnitCheckpointBySlug,
  getHskUnitCheckpointForLesson,
  hskUnitCheckpoints,
} from "../lib/hsk-unit-checkpoints";

test("HSK 1 Unit 1–3 checkpoints have valid structure, answers, and Cloudinary DragonHD audio", () => {
  assert.deepEqual(
    hskUnitCheckpoints.map((cp) => cp.slug),
    [
      "hsk-1-unit-1-checkpoint",
      "hsk-1-unit-2-checkpoint",
      "hsk-1-unit-3-checkpoint",
    ],
  );

  for (const cp of hskUnitCheckpoints) {
    assert.equal(cp.hskLevel, 1);
    assert.equal(cp.duration, 5);
    assert.equal(cp.price, 0);
    assert.equal(cp.allowPinyinToggle, true);
    assert.equal(cp.questions.length, 12);

    const listeningCount = cp.questions.filter(
      (q) => q.section === QuestionSection.LISTENING,
    ).length;
    assert.equal(listeningCount, 4, `${cp.slug} should have 4 LISTENING questions`);

    for (const q of cp.questions) {
      assert.ok(q.questionText.trim().length > 0);
      assert.ok(q.pinyin.trim().length > 0);
      assert.ok(q.explanation.trim().length > 0);
      assert.ok(q.optionA.trim().length > 0);
      assert.ok(q.optionB.trim().length > 0);
      assert.ok(q.optionC.trim().length > 0);
      assert.ok(q.optionD.trim().length > 0);
      assert.ok(["A", "B", "C", "D"].includes(q.correctAnswer));

      if (q.section === QuestionSection.LISTENING) {
        assert.ok(
          q.audioUrl?.startsWith("https://res.cloudinary.com/") &&
            q.audioUrl.endsWith(".mp3"),
          `Missing Cloudinary MP3 URL for ${cp.slug}: ${q.audioText}`,
        );
      }
    }
  }
});

test("checkpoint lookup helpers map end-of-unit HSK 1 lessons accurately", () => {
  assert.equal(
    getHskUnitCheckpointForLesson("hsk-1", 4)?.slug,
    "hsk-1-unit-1-checkpoint",
  );
  assert.equal(
    getHskUnitCheckpointForLesson("hsk-1", 8)?.slug,
    "hsk-1-unit-2-checkpoint",
  );
  assert.equal(
    getHskUnitCheckpointForLesson("hsk-1", 12)?.slug,
    "hsk-1-unit-3-checkpoint",
  );
  assert.equal(getHskUnitCheckpointForLesson("hsk-1", 1), null);
  assert.equal(getHskUnitCheckpointForLesson("elementary-1", 4), null);
  assert.equal(
    findHskUnitCheckpointBySlug("hsk-1-unit-2-checkpoint")?.unitNumber,
    2,
  );
});
