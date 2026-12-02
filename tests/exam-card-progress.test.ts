import assert from "node:assert/strict";
import test from "node:test";
import { getExamCardProgress } from "../lib/exam-card-progress";

const now = new Date("2026-12-01T12:00:00Z");
const completed = { id: "finished", status: "SUBMITTED", score: "65.00", expiresAt: now };
test("unattempted cards have no personal status", () => {
  assert.equal(getExamCardProgress([], now), undefined);
});
test("completed cards link to the newest result with numeric score", () => {
  assert.deepEqual(getExamCardProgress([completed, { ...completed, id: "older" }], now),
    { status: "completed", attemptId: "finished", score: 65 });
});
test("unfinished attempts take priority over completed history", () => {
  const active = { ...completed, id: "unfinished", status: "IN_PROGRESS", expiresAt: new Date(now.getTime() + 1000) };
  assert.deepEqual(getExamCardProgress([active, completed], now), { status: "active", attemptId: "unfinished" });
});
test("deadline equality is expired and must use finalization flow", () => {
  assert.deepEqual(getExamCardProgress([{ ...completed, status: "IN_PROGRESS" }], now),
    { status: "expired", attemptId: "finished" });
});
