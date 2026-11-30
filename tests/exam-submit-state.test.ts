import assert from "node:assert/strict";
import test from "node:test";
import {
  getAutosaveDebounceMs,
  getSubmissionFailureAction,
  isAttemptEditingLocked,
  NORMAL_AUTOSAVE_DEBOUNCE_MS,
  shouldClearLocalAttemptBackup,
} from "../lib/exam-submit-state";

test("flushes autosave immediately near expiry to avoid losing pre-deadline answers", () => {
  assert.equal(getAutosaveDebounceMs(30_000), NORMAL_AUTOSAVE_DEBOUNCE_MS);
  assert.equal(getAutosaveDebounceMs(10_000), 0);
  assert.equal(getAutosaveDebounceMs(500), 0);
});

test("locks answer editing after expiry, during submission, or once finalized", () => {
  const expiresAtMs = Date.parse("2026-11-29T12:00:00.000Z");

  assert.equal(
    isAttemptEditingLocked({
      remainingSeconds: 60,
      isSubmitting: false,
      isFinalized: false,
      expiresAtMs,
      nowMs: expiresAtMs - 60_000,
    }),
    false,
  );
  // Locked once timer hits zero (even while automatic submission is pending/retrying)
  assert.equal(
    isAttemptEditingLocked({
      remainingSeconds: 0,
      isSubmitting: false,
      isFinalized: false,
      expiresAtMs,
      nowMs: expiresAtMs,
    }),
    true,
  );
  // Locked between timer ticks when wall clock has passed expiresAt
  assert.equal(
    isAttemptEditingLocked({
      remainingSeconds: 1,
      isSubmitting: false,
      isFinalized: false,
      expiresAtMs,
      nowMs: expiresAtMs + 50,
    }),
    true,
  );
  // Locked during manual/auto submission
  assert.equal(
    isAttemptEditingLocked({
      remainingSeconds: 30,
      isSubmitting: true,
      isFinalized: false,
      expiresAtMs,
      nowMs: expiresAtMs - 30_000,
    }),
    true,
  );
  // Locked once finalized
  assert.equal(
    isAttemptEditingLocked({
      remainingSeconds: 30,
      isSubmitting: false,
      isFinalized: true,
      expiresAtMs,
      nowMs: expiresAtMs - 30_000,
    }),
    true,
  );
});

test("preserves local backup on failure, conflict, or expiry with unsaved local changes", () => {
  assert.equal(shouldClearLocalAttemptBackup(null, false), false);
  assert.equal(
    shouldClearLocalAttemptBackup({ status: "IN_PROGRESS", accepted: false }, false),
    false,
  );
  assert.equal(
    shouldClearLocalAttemptBackup({ status: "AUTO_SUBMITTED", accepted: false }, true),
    false,
  );
  assert.equal(
    shouldClearLocalAttemptBackup({ status: "AUTO_SUBMITTED", accepted: false }, false),
    true,
  );
  assert.equal(
    shouldClearLocalAttemptBackup({ status: "SUBMITTED", accepted: true }, true),
    true,
  );
});

test("schedules automatic retry when expiry overlaps a failed manual submission", () => {
  assert.equal(
    getSubmissionFailureAction({ hasExpired: false, hasPendingAutoSubmit: false }),
    "wait_for_user",
  );
  assert.equal(
    getSubmissionFailureAction({ hasExpired: true, hasPendingAutoSubmit: false }),
    "retry_expired",
  );
  assert.equal(
    getSubmissionFailureAction({ hasExpired: false, hasPendingAutoSubmit: true }),
    "retry_expired",
  );
});
