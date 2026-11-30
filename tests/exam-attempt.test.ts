import assert from "node:assert/strict";
import test from "node:test";
import { getAttemptAnswers, normalizeAttemptState } from "../lib/exam-attempt";

test("normalizeAttemptState sanitizes question indices, review flags, and answers", () => {
  const normalized = normalizeAttemptState({
    currentQuestionIndex: -3.7,
    reviewQuestionIds: [2, 2, 0, -1, 5],
    selectedAnswers: { 1: 0, 2: 3 },
  });

  assert.equal(normalized.currentQuestionIndex, 0);
  assert.deepEqual(normalized.reviewQuestionIds, [2, 5]);
  assert.deepEqual(normalized.selectedAnswers, { 1: 0, 2: 3 });
});

test("getAttemptAnswers rejects out-of-range or malformed answer records", () => {
  assert.deepEqual(getAttemptAnswers({ 1: 9 }), {});
  assert.deepEqual(getAttemptAnswers([0, 1]), {});
  assert.deepEqual(getAttemptAnswers({ 1: 2 }), { 1: 2 });
});
