import assert from "node:assert/strict";
import test from "node:test";
import { examHistoryWhere, parseExamHistoryQuery } from "../lib/exam-history";

test("history query validates status, level and pagination URL inputs", () => {
  assert.deepEqual(parseExamHistoryQuery({ status: "expired", level: "2", page: "3" }), { status: "expired", level: 2, page: 3 });
  for (const page of ["-1", "0", "1.5", "Infinity", "1e3", "9007199254740992", ["2", "3"]]) {
    assert.equal(parseExamHistoryQuery({ page }).page, 1);
  }
  for (const level of ["0", "7", "1.5", "", ["2", "3"]]) {
    assert.equal(parseExamHistoryQuery({ level }).level, null);
  }
  assert.equal(parseExamHistoryQuery({ status: ["completed", "active"] }).status, "all");
  assert.deepEqual(parseExamHistoryQuery({}), { status: "all", level: null, page: 1 });
});

test("history filtering always scopes the learner and distinguishes exact deadline expiry", () => {
  const now = new Date("2026-12-03T00:00:00Z");
  assert.deepEqual(examHistoryWhere("learner", "all", null, now), { userId: "learner" });
  assert.deepEqual(examHistoryWhere("learner", "active", 2, now), {
    userId: "learner", status: "IN_PROGRESS", expiresAt: { gt: now }, exam: { hskLevel: 2 },
  });
  assert.deepEqual(examHistoryWhere("learner", "expired", null, now), {
    userId: "learner", status: "IN_PROGRESS", expiresAt: { lte: now },
  });
  assert.deepEqual(examHistoryWhere("learner", "completed", null, now), {
    userId: "learner", status: { not: "IN_PROGRESS" },
  });
});
