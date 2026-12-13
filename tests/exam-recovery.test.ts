import assert from "node:assert/strict";
import test from "node:test";
import type { DatabaseAttemptState } from "../lib/exam-attempt";
import { createLocalAttemptState, getAttemptRecovery } from "../lib/exam-attempt-storage";

const baseAttempt: DatabaseAttemptState = {
  id: "att_1",
  currentQuestionIndex: 0,
  progressRevision: 2,
  selectedAnswers: { 1: 0 },
  reviewQuestionIds: [],
  expiresAt: "2099-01-01T00:00:00.000Z",
  status: "IN_PROGRESS",
};

test("recovers unsaved local answers for the same attempt and revision", () => {
  const local = createLocalAttemptState({
    attemptId: "att_1",
    expiresAt: baseAttempt.expiresAt,
    baseRevision: 2,
    currentQuestionIndex: 1,
    selectedAnswers: { 1: 0, 2: 1 },
    reviewQuestionIds: [2],
  });

  const result = getAttemptRecovery(baseAttempt, JSON.stringify(local), Date.parse("2026-01-01T00:00:00.000Z"));
  assert.equal(result.conflict, false);
  assert.deepEqual(result.backup?.selectedAnswers, { 1: 0, 2: 1 });
});

test("flags conflict when server revision changed on another device", () => {
  const local = createLocalAttemptState({
    attemptId: "att_1",
    expiresAt: baseAttempt.expiresAt,
    baseRevision: 1,
    currentQuestionIndex: 1,
    selectedAnswers: { 1: 1 },
    reviewQuestionIds: [],
  });

  const result = getAttemptRecovery(baseAttempt, JSON.stringify(local), Date.parse("2026-01-01T00:00:00.000Z"));
  assert.equal(result.conflict, true);
  assert.ok(result.backup);
});

test("ignores backups for completed or expired attempts", () => {
  const local = createLocalAttemptState({
    attemptId: "att_1",
    expiresAt: baseAttempt.expiresAt,
    baseRevision: 2,
    currentQuestionIndex: 1,
    selectedAnswers: { 1: 1 },
    reviewQuestionIds: [],
  });

  const submitted = getAttemptRecovery({ ...baseAttempt, status: "SUBMITTED" }, JSON.stringify(local));
  assert.equal(submitted.backup, null);
});

test("an early reading transition offers the previous deadline's draft for comparison", () => {
  const draft = createLocalAttemptState({ ...baseAttempt, attemptId: baseAttempt.id, baseRevision: 2, selectedAnswers: { 3: 1 } });
  const shortened = { ...baseAttempt, expiresAt: "2098-12-31T23:59:00.000Z", progressRevision: 3 };
  const recovery = getAttemptRecovery(shortened, JSON.stringify(draft));
  assert.deepEqual(recovery.backup?.selectedAnswers, { 3: 1 });
  assert.equal(recovery.conflict, true);
  assert.equal(getAttemptRecovery(baseAttempt, JSON.stringify({ ...draft, expiresAt: shortened.expiresAt })).backup, null);
});
