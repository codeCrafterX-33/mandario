import test from "node:test";
import assert from "node:assert/strict";
import { createAttemptSync } from "../src/features/exam/attemptSync.ts";

const server = {
  attemptId: "paper", expiresAt: "2099-01-01T00:00:00.000Z", progressRevision: 4,
  currentQuestionIndex: 0, reviewQuestionIds: [], selectedAnswers: { 1: 1 },
};
const edit = { selectedAnswers: { 1: 1, 2: 0 } };
const pending = { ...server, ...edit, baseRevision: 4 };
const ack = (kind, payload) => ({
  attemptId: server.attemptId, accepted: true, progressRevision: payload.baseRevision + 1,
  status: kind === "submit" ? "SUBMITTED" : "IN_PROGRESS",
});

function fixture(local = null, reply = ack) {
  const calls = [];
  const backups = [];
  const writer = createAttemptSync(server, local, async (kind, payload) => {
    calls.push({ kind, payload });
    return reply(kind, payload);
  }, (backup) => backups.push(backup));
  return { writer, calls, backups };
}

test("coalesced edits share one acknowledged base; only an acknowledged save clears the draft", async () => {
  const { writer, calls, backups } = fixture();
  writer.edit(edit);
  writer.edit({ currentQuestionIndex: 1 });
  assert.equal(backups.at(-1).baseRevision, 4);
  assert.equal(await writer.flush("save"), "saved");
  assert.equal(calls.length, 1);
  assert.equal(calls[0].payload.baseRevision, 4);
  assert.equal("progressRevision" in calls[0].payload, false);
  assert.deepEqual(calls[0].payload.selectedAnswers, edit.selectedAnswers);
  assert.equal(calls[0].payload.currentQuestionIndex, 1);
  assert.equal(backups.at(-1), null);
});

test("a conflict freezes queued and future writes, including submit; the newest draft survives", async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const { writer, calls, backups } = fixture(null, () => gate);
  writer.edit(edit);
  const saving = writer.flush("save");
  await Promise.resolve();
  writer.edit({ reviewQuestionIds: [2] });
  const submitting = writer.flush("submit");
  release({ attemptId: "paper", status: "IN_PROGRESS", accepted: false, progressRevision: 5 });
  assert.equal(await saving, "conflict");
  await submitting;
  writer.edit({ currentQuestionIndex: 1 });
  await writer.flush("reading");
  assert.equal(calls.length, 1);
  assert.equal(writer.blocked, true);
  assert.deepEqual(backups.at(-1).reviewQuestionIds, [2]);
  assert.equal(backups.at(-1).baseRevision, 4);
});

test("a pending save completes before submit and cannot clear later edits", async () => {
  let release;
  const gate = new Promise((resolve) => { release = resolve; });
  const { writer, calls, backups } = fixture(null, (kind, payload) => kind === "save" ? gate : ack(kind, payload));
  writer.edit(edit);
  const saving = writer.flush("save");
  await Promise.resolve();
  assert.equal(calls.length, 1);
  writer.edit({ reviewQuestionIds: [1, 2] });
  const submitting = writer.flush("submit");
  assert.equal(calls.length, 1);
  release(ack("save", calls[0].payload));
  await saving;
  assert.equal(await submitting, "complete");
  assert.deepEqual(calls.map(({ kind, payload }) => [kind, payload.baseRevision]), [["save", 4], ["submit", 5]]);
  assert.deepEqual(calls[1].payload.reviewQuestionIds, [1, 2]);
  assert.equal(backups.at(-2).baseRevision, 5);
  assert.equal(backups.at(-1), null);
});

test("only a same-base draft can be resumed; legacy counters and changed timers cannot rebase", async () => {
  const { writer, calls } = fixture(pending);
  assert.equal(writer.blocked, false);
  assert.deepEqual(writer.sheet.selectedAnswers, edit.selectedAnswers);
  assert.equal(await writer.flush("save"), "saved");
  assert.equal(calls[0].payload.baseRevision, 4);
  for (const local of [
    { ...server, ...edit, progressRevision: 100 },
    { ...pending, baseRevision: 3 },
    { ...pending, expiresAt: "2098-12-31T23:59:00.000Z" },
  ]) {
    const stale = fixture(local);
    assert.equal(stale.writer.blocked, true);
    assert.deepEqual(stale.writer.sheet.selectedAnswers, edit.selectedAnswers);
    await stale.writer.flush("submit");
    assert.equal(stale.calls.length, 0);
    assert.deepEqual(stale.backups, []);
  }
  assert.equal(fixture({ ...server, progressRevision: 9 }).writer.blocked, false);
  assert.deepEqual(fixture({ ...pending, attemptId: "other" }).writer.sheet.selectedAnswers, server.selectedAnswers);
});

test("a lost acknowledgement never advances the base or deletes local work", async () => {
  let dropped = true;
  const { writer, backups, calls } = fixture(null, (kind, payload) => {
    if (dropped) throw new Error("offline");
    return ack(kind, payload);
  });
  writer.edit(edit);
  await assert.rejects(writer.flush("save"), /offline/);
  assert.deepEqual(backups.at(-1).selectedAnswers, edit.selectedAnswers);
  dropped = false;
  assert.equal(await writer.flush("reading"), "reading");
  assert.deepEqual(calls.map(({ payload }) => payload.baseRevision), [4, 4]);
  assert.equal(calls[1].payload.startReading, true);
});

test("an unacknowledged expiry keeps pending edits; disposed screens cannot send queued saves", async () => {
  const expired = fixture(pending, () => ({ accepted: false, status: "AUTO_SUBMITTED", attemptId: "paper", progressRevision: 4 }));
  assert.equal(await expired.writer.flush("submit"), "endedWithDraft");
  assert.equal(expired.backups.length, 0);
  const closing = fixture(pending);
  const save = closing.writer.flush("save");
  closing.writer.dispose();
  await save;
  assert.equal(closing.calls.length, 0);
  assert.equal(closing.backups.length, 0);
});

test("late listening acknowledgement preserves newer reading edits and requires confirmation before submit", async () => {
  let release;
  const { writer, calls } = fixture(null, (kind, body) => body.baseRevision === 4
    ? new Promise(resolve => { release = resolve; })
    : ack(kind, body));
  writer.edit({ selectedAnswers: { 1: 0 } });
  const saving = writer.flush("save");
  await Promise.resolve();
  writer.edit({ selectedAnswers: { 1: 0, 2: 1 } });
  const submitting = writer.flush("submit");
  release({ ...ack("save", calls[0].payload), savedState: server, rejectedQuestionIds: [1] });
  assert.equal(await saving, "sectionClosed");
  assert.equal(await submitting, "ignored");
  assert.deepEqual(writer.sheet.selectedAnswers, { 1: 1, 2: 1 });
  assert.equal(await writer.flush("submit"), "complete");
  assert.equal(calls.length, 2);
});

test("lost final receipt can confirm answers against the terminal server sheet", async () => {
  const { writer, backups } = fixture(pending, () => ({
    attemptId: server.attemptId, status: "SUBMITTED", accepted: false,
    progressRevision: 5, savedState: { ...pending, currentQuestionIndex: 1 },
  }));
  assert.equal(await writer.flush("submit"), "complete");
  assert.equal(backups.at(-1), null);
});

const latest = {
  ...server, status: "IN_PROGRESS", progressRevision: 5,
  questions: [{ id: 1, section: "LISTENING", options: ["A", "B"] }, { id: 2, section: "READING", options: ["A", "B"] }],
};

test("a changed timer, ended attempt or newly locked section cannot be merged", async () => {
  const backup = { ...pending, selectedAnswers: { 1: 0 }, baseRevision: 3 };
  const { writer, calls } = fixture(backup);
  for (const patch of [{ expiresAt: new Date(0).toISOString() }, { attemptId: "other" }, { status: "AUTO_SUBMITTED" }]) {
    assert.equal(writer.compare({ ...latest, ...patch }), null);
    assert.equal(await writer.reconcile(["answer:1"], Date.now()), "ignored");
  }
  const now = Date.now();
  writer.compare({ ...latest, paperPhases: [
    { endsAt: now, editable: ["LISTENING"] }, { endsAt: now + 20000, editable: ["READING"] },
  ] });
  assert.equal(await writer.reconcile(["answer:1"], now), "conflict");
  assert.equal(calls.length, 0);
});

test("reconciliation keeps the backup on partial, mismatched or lost receipts", async () => {
  for (const receipt of [
    { rejectedQuestionIds: [2] }, { savedState: server }, { progressRevision: 7 }, { accepted: false }, { accepted: "false" }, null,
  ]) {
    const { writer, backups } = fixture({ ...pending, baseRevision: 3 }, (kind, body) => {
      if (!receipt) throw new Error("offline");
      return { ...ack(kind, body), savedState: body, ...receipt };
    });
    writer.compare(latest);
    if (receipt) assert.equal(await writer.reconcile(["answer:2"], Date.now()), "conflict");
    else await assert.rejects(writer.reconcile(["answer:2"], Date.now()), /offline/);
    assert.equal(writer.blocked, true);
    assert.equal(backups.length, 0);
    assert.deepEqual(writer.sheet.selectedAnswers, edit.selectedAnswers);
  }
});
