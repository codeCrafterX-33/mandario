import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";

// Keep the actual screen, navigation header and query cache mounted through the wait.
function mount(t, route, fetch, overrides = {}) {
  return screen(t, route, fetch, {
    "expo-router": { useLocalSearchParams: () => ({ noteId: "class", attemptId: "mock" }), useRouter: () => ({}) },
    "./usePreviousPage": { usePreviousPage: () => ({ label: "Study", goBack() {} }) },
    "lucide-react-native": { ChevronLeft: () => null, Plus: () => null },
    "@react-native-async-storage/async-storage": { getItem: async () => null },
    "@/features/learn/RevisionBookShell": { RevisionBookShell: () => null },
    ...overrides,
  }, {
    "@/components/StudioHeader": "../src/components/StudioHeader.tsx",
    "@/features/profile/NoteLessonPicker": "../src/features/profile/NoteLessonPicker.tsx",
  });
}

test("tools keep navigation while waiting, then show real results, not placeholders over empty states", async t => {
  const report = { title: "Mock", percentage: 75,
    review: { questions: [], sections: [], correctCount: 3, incorrectCount: 1, unansweredCount: 0 } };
  for (const [route, label, data, ready] of [
    ["profile/review", "Loading review queue", { items: [] }, /No questions to review/],
    ["profile/review/retry", "Loading practice questions", { questions: [] }, /caught up/],
    ["profile/notes/index", "Loading saved notes", { notes: [] }, /saved notes will appear/],
    ["results/[attemptId]", "Loading exam report", { result: report }, /75%/],
  ]) {
    const request = Promise.withResolvers();
    const ui = await mount(t, route, () => request.promise);
    assert.ok(ui.button(/^Back to Study$/));
    assert.equal(ui.all("menu").length, 1);
    assert.deepEqual(ui.busyLabels(), [label]);
    assert.doesNotMatch(ui.text(), ready);
    await act(async () => request.resolve(data));
    assert.deepEqual(ui.busyLabels(), []);
    assert.match(ui.text(), ready);
  }
});

test("a failed fetch removes the skeleton and a retry restores the quiz catalog", async t => {
  const request = Promise.withResolvers();
  let first = true;
  const ui = await mount(t, "quizzes/index", () => first ? request.promise : { checkpoints: [], skillDrills: [] }, {
    "expo-router": { useLocalSearchParams: () => ({ track: "hsk" }), useRouter: () => ({}) },
  });
  assert.deepEqual(ui.busyLabels(), ["Loading quizzes"]);
  await act(async () => request.reject(new Error("offline")));
  assert.deepEqual(ui.busyLabels(), []);
  first = false;
  await ui.press(/Try again/);
  assert.match(ui.text(), /No quizzes are available yet/);
});

test("course totals and exam history resolve independently without hiding filters", async t => {
  const totals = Promise.withResolvers(), history = Promise.withResolvers();
  const ui = await mount(t, "profile/progress", url => url.endsWith("bootstrap") ? totals.promise : history.promise);
  assert.deepEqual(ui.busyLabels().sort(), ["Loading exam history", "Loading your course progress"]);
  assert.ok(ui.button(/^HSK 2$/));
  await act(async () => totals.resolve({ authenticated: true, stats: { completedLessons: 3 } }));
  assert.match(ui.text(), /3 lessons completed/);
  assert.deepEqual(ui.busyLabels(), ["Loading exam history"]);
  await act(async () => history.resolve({ attempts: [], page: 1, pages: 1 }));
  assert.deepEqual(ui.busyLabels(), []);
  assert.match(ui.text(), /No attempts match/);
});

test("refetch leaves the goal editor and draft visible without enabling a stale save", async t => {
  let request = Promise.withResolvers();
  const ui = await mount(t, "profile/goal", () => request.promise);
  assert.deepEqual(ui.busyLabels(), ["Loading your goal"]);
  const data = { learningGoal: { trackId: "hsk-3", targetDate: "2027-05-01" } };
  await act(async () => request.resolve(data));
  await ui.press(/May 17, 2027/);
  request = Promise.withResolvers();
  await act(async () => { void ui.client.invalidateQueries({ queryKey: ["mobile-profile"] }); });
  assert.deepEqual(ui.busyLabels(), []);
  assert.equal(ui.button(/May 17, 2027/).accessibilityState.selected, true);
  assert.ok(!ui.button(/Save goal/));
  await act(async () => request.resolve(data));
  assert.equal(ui.button(/May 17, 2027/).accessibilityState.selected, true);
  assert.ok(ui.button(/Save goal/));
});

test("a missing remote note keeps its placeholder until local recovery finishes", async t => {
  const remote = Promise.withResolvers(), local = Promise.withResolvers();
  const ui = await mount(t, "profile/notes/[noteId]", () => remote.promise, {
    "@react-native-async-storage/async-storage": { getItem: () => local.promise },
  });
  assert.deepEqual(ui.busyLabels(), ["Loading study note"]);
  await act(async () => remote.resolve({ notes: [] }));
  assert.deepEqual(ui.busyLabels(), ["Loading study note"]);
  assert.doesNotMatch(ui.text(), /unavailable/);
  await act(async () => local.resolve(JSON.stringify({ title: "Draft", content: "你好", revision: 1 })));
  assert.deepEqual(ui.busyLabels(), []);
  assert.match(ui.text(), /Recovered draft/);
  assert.equal(ui.all("input")[1].value, "你好");
});

test("account checks stay local to the missing account details", async t => {
  const request = Promise.withResolvers();
  const ui = await mount(t, "(tabs)/profile", () => request.promise);
  assert.deepEqual(ui.busyLabels(), ["Checking learning access"]);
  assert.ok(ui.button(/Account settings/));
  await act(async () => request.resolve({ authenticated: true, user: { id: "learner" }, accessGranted: true }));
  assert.deepEqual(ui.busyLabels(), []);
  assert.match(ui.text(), /Active/);
  const settings = await mount(t, "profile/settings", () => assert.fail("Unexpected fetch"), {
    "@clerk/clerk-expo": {},
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ isLoaded: false, isConfigured: true }) },
  });
  assert.deepEqual(settings.busyLabels(), ["Loading account settings"]);
  assert.equal(settings.all("input").length, 0);
});
