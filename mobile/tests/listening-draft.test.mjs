import test from "node:test";
import assert from "node:assert/strict";
import { chooseListeningDraft } from "../src/features/listening/draft.ts";

const draft = {
  id: "1d9da1f5-b0cb-4a36-ae3e-56d51ec74f33",
  answers: [0, 1],
  time: 1000,
  measured: true,
  coverage: { playedRatio: 1, normalRatio: 1, skippedAudio: false, repeated: false, assistedBeforeCheck: false, checkStarted: true },
  assistance: { slowModeUsed: false, maxTranscriptLayer: 0, replayEvents: [], correctedQuestions: [] },
};

test("recover only drafts that preserve recorded first answers", () => {
  assert.equal(chooseListeningDraft(draft, { id: draft.id, answers: [0] }, [2, 2]), draft);
  assert.equal(chooseListeningDraft(draft, { id: draft.id, answers: [1] }, [2, 2]), null);
  assert.equal(chooseListeningDraft(draft, { id: "other", answers: [], updatedAt: new Date(2000).toISOString() }, [2, 2]), null);
});

test("reject malformed stored measurement before retrying the request", () => {
  assert.equal(chooseListeningDraft({ ...draft, coverage: {} }, null, [2, 2]), null);
  assert.equal(chooseListeningDraft({ ...draft, assistance: { ...draft.assistance, replayEvents: [false] } }, null, [2, 2]), null);
  assert.equal(chooseListeningDraft({ ...draft, coverage: { ...draft.coverage, checkStarted: false } }, null, [2, 2]), null);
});

test("restore valid speaking participation and reject unavailable line or role IDs", () => {
  const speaking = { shadowedLines: [1], recordedLines: [0], peekedLines: [], completedRoles: ["Teacher"] };
  const speakers = ["Teacher", "Student"];
  const local = { ...draft, speaking };
  assert.equal(chooseListeningDraft(local, null, [2, 2], speakers), local);
  assert.equal(chooseListeningDraft({ ...local, speaking: { ...speaking, recordedLines: [2] } }, null, [2, 2], speakers), null);
  assert.equal(chooseListeningDraft({ ...local, speaking: { ...speaking, completedRoles: ["Guest"] } }, null, [2, 2], speakers), null);
});
