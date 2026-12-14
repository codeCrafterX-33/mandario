import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";

const mount = (t, route, params, api) => {
  const routes = [];
  const router = { push: href => routes.push(href), replace: href => routes.push(href) };
  return screen(t, route, api, {
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => router },
  }).then(ui => ({ ...ui, routes }));
};

const reading = {
  databaseId: "r1", id: 1, section: "READING", question: "Choose the best answer.", status: "incorrect",
  options: ["甲", "乙"], correctAnswer: 1, selectedAnswer: 0, explanation: "Read again.",
  presentation: { body: [{ text: "Read this passage", pinyin: "passage pinyin" }], statement: [{ text: "Second line" }],
    optionPinyin: ["jiǎ", "yǐ"], optionImages: ["/api/exam-media/test/option.webp"] },
};
const writing = {
  databaseId: "w2", id: 2, section: "WRITING", status: "review", question: "Write one sentence.",
  options: ["我喜欢茶。"], correctAnswer: 0, selectedAnswer: "我爱茶。",
  presentation: { responseMode: "TEXT_REVIEW" },
};
const result = {
  id: "a", title: "Mock", level: 3, percentage: 0, retryAvailable: true,
  nextPractice: { title: "Listening practice", detail: "Review at this level", action: "Open Listening Lab", href: "/learn/hsk/listening?track=hsk-3" },
  answerReviews: { r1: { guide: "Remember the context.", units: [{ role: "passage", chinese: "茶", pinyin: "chá", english: "tea" }] } },
  review: { sections: [], reviewCount: 1, correctCount: 0, incorrectCount: 1, unansweredCount: 0, questions: [reading, writing] },
};

test("results open the requested writing question, show the guide and restore rich reading review", async t => {
  const writes = [];
  const ui = await mount(t, "results/[attemptId]", { attemptId: "a", question: "2" }, async (_, opts) => {
    if (opts.method) { writes.push(opts.body); return { saved: true }; }
    return { result };
  });
  assert.match(ui.text(), /Source reference answer: 我喜欢茶。/);
  assert.match(ui.text(), /Your answer: 我爱茶。/);
  assert.doesNotMatch(ui.text(), /Read this passage/);
  await ui.press(/Mark writing reviewed/);
  assert.deepEqual(writes, [{ action: "markWritingReviewed", attemptId: "a", questionId: "w2" }]);
  assert.match(ui.text(), /Writing reviewed/);
  await ui.press(/^Incorrect$/);
  assert.match(ui.text(), /Read this passage/);
  assert.match(ui.text(), /Second line/);
  assert.match(ui.text(), /yǐ/);
  assert.match(ui.text(), /Remember the context/);
  assert.match(ui.text(), /tea/);
  assert.equal(ui.all("image").find(image => image.source.uri?.endsWith("option.webp")).source.headers.Authorization, "Bearer session-test");
  await ui.press(/Open Listening Lab/);
  await ui.press(/HSK readiness by skill/);
  assert.deepEqual(ui.routes, ["/learn/hsk/listening?track=hsk-3", { pathname: "/profile/progress", params: { level: "3" } }]);
});

test("review queue reveals the answer on demand and routes to the exact question", async t => {
  const ui = await mount(t, "profile/review", {}, async () => ({
    items: [{ attemptId: "a", examTitle: "Mock", databaseId: "q", id: 61, question: "Read this",
      reason: "Incorrect", answer: "Correct option", explanation: "Here is why.", nextReviewAt: "2027-03-04T12:00:00Z",
      body: "The passage" }], hasNext: false,
  }));
  assert.match(ui.text(), /Q61/);
  assert.match(ui.text(), /The passage/);
  assert.match(ui.text(), /2027-03-04/);
  assert.doesNotMatch(ui.text(), /Here is why/);
  await ui.press(/Show answer/);
  assert.match(ui.text(), /Correct option/);
  assert.match(ui.text(), /Here is why/);
  await ui.press(/Open full result/);
  assert.deepEqual(ui.routes, [{ pathname: "/results/[attemptId]", params: { attemptId: "a", question: "61" } }]);
});

test("retry keeps a stable round while refreshing caches, reports cleared count and next due time", async t => {
  const items = ["One", "Two"].map((question, i) => ({
    ...reading, question, databaseId: "q" + i, id: i + 1, attemptId: "a", examTitle: "Mock", dueAt: null,
  }));
  const api = async (_, opts) => !opts.method ? { questions: items } : {
    correct: opts.body.questionId === "q0", correctAnswer: "乙", explanation: "Try reading it aloud.",
  };
  const ui = await mount(t, "profile/review/retry", { attemptId: "a" }, api);
  const key = ["mobile-review-retry", "learner", "a"];
  const all = ["mobile-review-retry", "learner", undefined];
  ui.client.setQueryData(all, { questions: items });
  await ui.press(/^乙$/);
  await ui.press(/Check answer/);
  assert.ok(ui.client.getQueryState(all).isInvalidated);
  await act(async () => { ui.client.setQueryData(key, { questions: [] }); });
  await ui.press(/Next question/);
  assert.match(ui.text(), /Two/);
  await ui.press(/^甲$/);
  await ui.press(/Check answer/);
  assert.match(ui.text(), /three days/);
  await ui.press(/Finish retry/);
  assert.match(ui.text(), /1 of 2 cleared/);
  await ui.press(/Back to review queue/);
  assert.deepEqual(ui.routes, ["/profile/review"]);
});

test("quiz checkpoints link to their exact lessons, and a failed load offers retry", async t => {
  let offline = true;
  const ui = await mount(t, "quizzes/index", { track: "hsk" }, async () => {
    if (offline) throw new Error("offline");
    return { checkpoints: [{ id: "a", slug: "cp", hskLevel: 2, unitNumber: 4, lessonRange: "Lessons 13–16",
      title: "Checkpoint four", subjects: ["Listening"], duration: 5, questionCount: 4 }], skillDrills: [] };
  });
  offline = false;
  await ui.press(/Try again/);
  assert.match(ui.text(), /Lessons 13–16/);
  await ui.press(/Review lessons/);
  assert.deepEqual(ui.routes, [{ pathname: "/(tabs)/learn", params: { track: "hsk-2", unit: "4" } }]);
});

test("quizzes preserve the chosen level across drills and reveal the full topic list", async t => {
  const ui = await mount(t, "quizzes/index", { level: "2" }, async () => ({
    checkpoints: [1, 2].map(level => ({
      id: String(level), slug: `hsk-${level}-unit-1-checkpoint`, hskLevel: level, unitNumber: 1,
      title: "Unit 1", lessonRange: "Lessons 1–4", description: "Practise 会 and 能.",
      subjects: ["Listening"], duration: 5, questionCount: 12,
    })),
    skillDrills: [{ id: "d", slug: "reading", title: "Reading", categoryName: "HSK 2", duration: 10, questionCount: 5, isFree: true }],
  }));
  assert.equal(ui.button(/^HSK 2$/).accessibilityState.selected, true);
  assert.doesNotMatch(ui.text(), /Greetings|Practise/);
  await ui.press(/^Topics$/);
  assert.match(ui.text(), /Practise 会 and 能/);
  await ui.press(/^Topics$/);
  assert.doesNotMatch(ui.text(), /Practise/);
  await ui.press(/^HSK 1$/);
  await ui.press(/^Skill drills$/);
  await ui.press(/Start drill/);
  await ui.press(/^Unit checkpoints$/);
  assert.equal(ui.button(/^HSK 1$/).accessibilityState.selected, true);
  await ui.press(/^Start quiz$/);
  assert.deepEqual(ui.routes, ["/exam/reading", "/exam/hsk-1-unit-1-checkpoint"]);
});

test("all 24 advanced booklets have local art, with compact review and start for HSK 6 Unit 10", async t => {
  const { existsSync } = await import("node:fs");
  const checkpoints = [4, 5, 6].flatMap(level =>
    Array.from({ length: [5, 9, 10][level - 4] }, (_, n) => {
      const slug = `hsk-${level}-unit-${n + 1}-checkpoint`;
      return {
        id: slug, slug, hskLevel: level, unitNumber: n + 1, title: "Fallback booklet",
        lessonRange: `Lessons ${n * 4 + 1}–${n * 4 + 4}`, subjects: ["Listening", "Reading", "Vocabulary", "Grammar"],
        description: "Review this unit.", duration: 5, questionCount: 12,
      };
    }));
  const load = async () => ({ checkpoints, skillDrills: [] });
  const regular = await mount(t, "quizzes/index", { track: "hsk" }, load);
  assert.doesNotMatch(regular.text(), /Fallback booklet/);
  const pictures = regular.all("image").filter(image => image.source?.uri?.includes("/images/mandario/course/"));
  assert.equal(pictures.length, checkpoints.length);
  for (const picture of pictures) {
    const asset = new URL(picture.source.uri).pathname;
    assert.ok(existsSync(new URL("../../public" + asset, import.meta.url)), asset);
  }

  const routes = [];
  const ui = await screen(t, "quizzes/index", load, {
    "expo-router": { useLocalSearchParams: () => ({ level: "6" }), useRouter: () => ({ push: route => routes.push(route) }) },
    "react-native": { useWindowDimensions: () => ({ width: 320, height: 650, fontScale: 2 }) },
  });
  assert.equal(ui.button(/^HSK 6$/).accessibilityState.selected, true);
  assert.match(ui.text(), /HSK 6 · Unit 10 Comprehension & summary Lessons 37–40/);
  assert.doesNotMatch(ui.text(), /HSK [45] · Unit/);
  assert.ok(!ui.all("image").some(image => image.source?.uri?.includes("/images/mandario/course/")));
  await ui.press(/^Review lessons for HSK 6 · Unit 10$/);
  await ui.press(/^Start quiz for HSK 6 · Unit 10$/);
  assert.deepEqual(routes, [
    { pathname: "/(tabs)/learn", params: { track: "hsk-6", unit: "10" } },
    "/exam/hsk-6-unit-10-checkpoint",
  ]);
});
