import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import { createAttemptSync } from "../src/features/exam/attemptSync.ts";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

const paper = {
  attemptId: "first", status: "IN_PROGRESS", exam: { title: "Practice" },
  expiresAt: "2099-01-01T00:00:00.000Z", progressRevision: 3,
  currentQuestionIndex: 0, selectedAnswers: {}, reviewQuestionIds: [],
  questions: [1, 2].map(id => ({ id, section: "READING", question: "Question " + id, options: ["Yes", "No"] })),
};

async function mount(t, server, reply, backup = null) {
  const writes = [];
  const destinations = [];
  let choices;
  let fetches = 0;
  const router = { replace: value => destinations.push(value) };
  const getToken = async () => "test-token";
  const ui = await screen(t, "exam/[slug]/attempt", async (url, options) => {
    assert.equal(url, "/api/mobile/attempts/first");
    assert.equal(options.token, "test-token");
    if (!options.method) {
      fetches++;
      return structuredClone(await server);
    }
    writes.push(options);
    return reply(options);
  }, {
    "react-native": {
      Alert: { alert: (_title, _message, buttons) => { choices = buttons; } },
      AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
    },
    "@react-navigation/native": { useIsFocused: () => true },
    "expo-audio": { createAudioPlayer: () => assert.fail("Unexpected audio"), setAudioModeAsync: async () => {} },
    "@/features/exam/timedPaper": timedPaper,
    "lucide-react-native": { Flag: () => null, Grid: () => null, Volume2: () => null },
    "expo-router": { useLocalSearchParams: () => ({ slug: "sample", attemptId: "first" }), useRouter: () => router },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ getToken, userId: "learner" }) },
    "@/features/exam/attemptSync": { createAttemptSync },
    "@/features/exam/attemptRecovery": {
      readLocalAttemptBackup: async () => { if (backup instanceof Error) throw backup; return backup; },
      storeLocalAttemptBackup: async (_id, draft) => { backup = draft; },
    },
  }, { "@/features/exam/ExamQuestionContent": "../src/features/exam/ExamQuestionContent.tsx" });
  return { ...ui, writes, destinations, backup: () => backup, fetches: () => fetches,
    confirm: () => act(async () => choices.find(choice => choice.style === "destructive").onPress()),
  };
}

test("resuming by slug shows a skeleton until the pending attempt is identified", async t => {
  const request = Promise.withResolvers();
  let next;
  const ui = await screen(t, "exam/[slug]/attempt", url => {
    assert.equal(url, "/api/mobile/exams/sample");
    return request.promise;
  }, {
    "expo-router": {
      useLocalSearchParams: () => ({ slug: "sample" }),
      Redirect: ({ href }) => { next = href; return null; },
    },
    "expo-audio": {},
    "@/features/exam/attemptSync": { createAttemptSync },
    "@/features/exam/attemptRecovery": {},
    "@/features/exam/timedPaper": timedPaper,
  }, { "@/features/exam/ExamQuestionContent": "../src/features/exam/ExamQuestionContent.tsx" });
  assert.deepEqual(ui.busyLabels(), ["Finding your exam"]);
  assert.equal(next, undefined);
  await act(async () => request.resolve({ activeAttempt: { attemptId: "first" } }));
  assert.deepEqual(ui.busyLabels(), []);
  assert.deepEqual(next, { pathname: "/exam/[slug]/attempt", params: { slug: "sample", attemptId: "first" } });
});

test("a delayed paper neither writes nor exposes questions before fresh answers arrive", async t => {
  const request = Promise.withResolvers();
  const ui = await mount(t, request.promise, () => assert.fail("Unexpected write"));
  assert.deepEqual(ui.busyLabels(), ["Loading exam paper"]);
  assert.ok(!ui.button(/Yes|Submit exam/));
  await act(async () => request.resolve({ ...paper, selectedAnswers: { 1: 1 } }));
  assert.deepEqual(ui.busyLabels(), []);
  assert.equal(ui.button(/No/).accessibilityState.selected, true);
  assert.deepEqual(ui.writes, []);
});

test("native autosave stops after an HTTP 200 conflict, preserves the local sheet and refreshes only on confirmation", async t => {
  const server = structuredClone(paper);
  const ui = await mount(t, server, () => {
    server.progressRevision = 4;
    server.selectedAnswers = { 1: 1 };
    return { attemptId: "first", status: "IN_PROGRESS", progressRevision: 4, accepted: false };
  });
  await ui.press(/Yes/);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 300)); });
  assert.equal(ui.writes.length, 1);
  assert.equal(ui.writes[0].method, "PATCH");
  assert.equal(ui.writes[0].body.baseRevision, 3);
  assert.match(ui.text(), /sync is paused/i);
  await ui.press(/^Next$/);
  assert.ok(!ui.button(/Submit exam/));
  assert.ok(!ui.button(/Yes/));
  await ui.press(/Load saved answers/);
  assert.deepEqual(ui.backup().selectedAnswers, { 1: 0 });
  assert.equal(ui.fetches(), 1);
  await ui.confirm();
  assert.equal(ui.fetches(), 2);
  assert.equal(ui.backup(), null);
  assert.equal(ui.writes.length, 1);
  assert.equal(ui.button(/No/).accessibilityState.selected, true);
});

test("native submit uses the latest coalesced answers and waits for confirmation before clearing the backup", async t => {
  const ui = await mount(t, paper, () => ({
    attemptId: "first", accepted: true, progressRevision: 4, status: "SUBMITTED",
  }));
  await ui.press(/Yes/);
  await ui.press(/^Next$/);
  await ui.press(/No/);
  assert.deepEqual(ui.backup().selectedAnswers, { 1: 0, 2: 1 });
  await ui.press(/^Submit exam$/);
  assert.equal(ui.writes.length, 0);
  await ui.press(/^Confirm submit$/);
  assert.equal(ui.writes.length, 1);
  assert.equal(ui.writes[0].method, "POST");
  assert.equal(ui.writes[0].body.baseRevision, 3);
  assert.deepEqual(ui.writes[0].body.selectedAnswers, { 1: 0, 2: 1 });
  assert.equal(ui.backup(), null);
  assert.deepEqual(ui.destinations, ["/results/first"]);
});

test("native retry after a dropped submission resends the same base and does not silently downgrade to a save", async t => {
  let offline = true;
  const ui = await mount(t, paper, () => {
    if (offline) throw new Error("Network unavailable");
    return { attemptId: "first", accepted: true, progressRevision: 4, status: "SUBMITTED" };
  });
  await ui.press(/Yes/);
  await ui.press(/^Next$/);
  await ui.press(/^Submit exam$/);
  assert.match(ui.text(), /1 unanswered/);
  await ui.press(/^Keep working$/);
  assert.equal(ui.writes.length, 0);
  await ui.press(/^Submit exam$/);
  await ui.press(/^Confirm submit$/);
  assert.deepEqual(ui.backup().selectedAnswers, { 1: 0 });
  offline = false;
  await ui.press(/Retry submission/);
  assert.deepEqual(ui.writes.map(({ method }) => method), ["POST", "POST"]);
  assert.deepEqual(ui.writes[0].body, ui.writes[1].body);
  assert.deepEqual(ui.destinations, ["/results/first"]);
});

test("a listening drill remains usable when device recovery and its recording are unavailable", async t => {
  const drill = { ...paper, questions: [{ ...paper.questions[0], section: "LISTENING", question: "你好！", audioUrl: null }] };
  const ui = await mount(t, drill, () => assert.fail("Unexpected write"), new Error("Storage unavailable"));
  assert.match(ui.text(), /Device recovery is unavailable/);
  await ui.press(/Play listening audio/);
  assert.equal(ui.plays[0].text, "你好！");
  assert.equal(ui.plays[0].url, null);
});

test("a reopened finished exam preserves answers that missed the deadline", async t => {
  const backup = { ...paper, baseRevision: 3, selectedAnswers: { 1: 0 } };
  const ui = await mount(t, { ...paper, status: "AUTO_SUBMITTED" }, () => assert.fail("Exam is closed"), backup);
  assert.deepEqual(ui.destinations, []);
  assert.match(ui.text(), /ended before all answers/);
  await ui.press(/View results/i);
  assert.deepEqual(ui.destinations, ["/results/first"]);
  assert.equal(ui.backup(), backup);
});

test("starting reading explains the lock and allows cancellation before changing the timer", async t => {
  const server = { ...paper, paperPhases: [{ name: "TRANSFER", endsAt: Date.now() + 60000, editable: ["LISTENING"] }] };
  const ui = await mount(t, server, () => {
    server.paperPhases[0].name = "READING";
    return { attemptId: "first", status: "IN_PROGRESS", accepted: true, progressRevision: 4 };
  });
  await ui.press(/^Start reading$/);
  assert.match(ui.text(), /listening answers.*locked/i);
  await ui.press(/^Keep reviewing$/);
  assert.equal(ui.writes.length, 0);
  await ui.press(/^Start reading$/);
  await ui.press(/^Confirm start reading$/);
  assert.equal(ui.writes.length, 1);
  assert.equal(ui.writes[0].body.startReading, true);
});

test("the timer expires even if the review dialog is open", async t => {
  t.mock.timers.enable({ apis: ["Date", "setInterval"], now: Date.now() });
  const ui = await mount(t, { ...paper, currentQuestionIndex: 1, expiresAt: new Date(Date.now() + 2000).toISOString() },
    () => ({ attemptId: "first", status: "AUTO_SUBMITTED", progressRevision: 4, accepted: false }));
  await ui.press(/^Submit exam$/);
  assert.equal(ui.writes.length, 0);
  await act(async () => t.mock.timers.tick(2100));
  assert.deepEqual(ui.writes.map(w => w.method), ["POST"]);
  assert.deepEqual(ui.destinations, ["/results/first"]);
});

test("compare rebases only the chosen local answer over freshly fetched remote edits", async t => {
  const server = { ...paper, progressRevision: 4, selectedAnswers: { 1: 1 } };
  const draft = { ...paper, baseRevision: 3, baseSheet: paper, selectedAnswers: { 1: 0, 2: 0 } };
  const ui = await mount(t, server, ({ body }) => {
    Object.assign(server, { selectedAnswers: body.selectedAnswers, progressRevision: body.baseRevision + 1 });
    return { attemptId: "first", accepted: true, status: "IN_PROGRESS", progressRevision: server.progressRevision, savedState: body };
  }, draft);
  server.progressRevision = 5;
  server.selectedAnswers[2] = 1;
  await ui.press(/^Compare answers$/);
  assert.equal(ui.fetches(), 2);
  assert.equal(ui.writes.length, 0);
  await ui.press(/^Use this device for question 2$/);
  await ui.press(/^Apply selected answers$/);
  assert.equal(ui.writes.length, 1);
  assert.equal(ui.writes[0].body.baseRevision, 5);
  assert.deepEqual(ui.writes[0].body.selectedAnswers, { 1: 1, 2: 0 });
  assert.equal(ui.backup(), null);
  assert.ok(!ui.button(/^Compare answers$/));
});

test("a second device changing the sheet again during comparison preserves the original draft", async t => {
  const server = { ...paper, progressRevision: 4, selectedAnswers: { 1: 1 } };
  const draft = { ...paper, baseRevision: 3, selectedAnswers: { 1: 0 } };
  const ui = await mount(t, server, () => ({
    attemptId: "first", accepted: false, progressRevision: 5, status: "IN_PROGRESS",
  }), draft);
  await ui.press(/^Compare answers$/);
  await ui.press(/^Use this device for question 1$/);
  await ui.press(/^Apply selected answers$/);
  assert.equal(ui.writes.length, 1);
  assert.equal(ui.backup(), draft);
  assert.match(ui.text(), /changed again/i);
  assert.ok(ui.button(/^Compare answers$/));
});
