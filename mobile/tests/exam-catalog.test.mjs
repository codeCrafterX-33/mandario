import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

const sample = {
  id: "a", title: "Starter sample", slug: "sample", hskLevel: 1, price: 0,
  examType: "HSK_MOCK", subjects: ["Listening", "Reading"], duration: 10, questionCount: 5,
};
const partial = {
  id: "b", title: "H50000", slug: "hsk-5-h50000", hskLevel: 5, price: 0,
  examType: "HSK_MOCK", subjects: ["Listening", "Reading", "Grammar"], duration: 85, questionCount: 90,
  paper: { edition: "HSK 2.0", scope: "Listening and reading practice", listeningCount: 45, readingCount: 45, writingCount: 0 },
};
const categories = [
  { id: "free", slug: "free-practice", name: "Diagnostic", exams: [sample] },
  { id: "upper", slug: "hsk-5-6", name: "Advanced", exams: [partial] },
];

function mount(t, route, params, data, overrides = {}) {
  return screen(t, route, async () => data, {
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({}) },
    "react-native": { AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
    "expo-audio": { createAudioPlayer: () => assert.fail("Unexpected audio"), setAudioModeAsync: async () => {} },
    "@/features/exam/timedPaper": timedPaper,
    "expo-video": { useVideoPlayer: () => ({ pause() {}, play() {} }), VideoView: () => null },
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native-reanimated": { useReducedMotion: () => true },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
    "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: () => null },
    ...overrides,
  }, { "../(tabs)/exams": "../app/(tabs)/exams.tsx" });
}

test("HSK directory and overview keep the artwork and suppress empty results until resolved", async t => {
  for (const [route, params, label, result, ready] of [
    ["hsk-exams/[category]", { category: "level-5" }, "Loading exam catalog", { categories }, /H50000/],
    ["exam/[slug]/index", { slug: partial.slug }, "Loading exam details", { exam: partial }, /Begin timed exam/],
  ]) {
    const request = Promise.withResolvers();
    const ui = await mount(t, route, params, request.promise);
    assert.ok(ui.all("image").length > 0);
    assert.deepEqual(ui.busyLabels(), [label]);
    assert.doesNotMatch(ui.text(), /No practice papers|Loading…|Begin timed exam/i);
    await act(async () => request.resolve(result));
    assert.deepEqual(ui.busyLabels(), []);
    assert.match(ui.text(), ready);
  }
});

test("the HSK level route filters across categories and can return to every paper", async t => {
  let bookLevel;
  const ui = await mount(t, "hsk-exams/[category]", { category: "level-5" }, { categories }, {
    "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: ({ initialLevel }) => { bookLevel = initialLevel; return null; } },
  });
  assert.match(ui.text(), /H50000/);
  assert.equal(bookLevel, undefined);
  assert.match(ui.text(), /Build your word memory/);
  assert.doesNotMatch(ui.text(), /Starter sample/);
  assert.match(ui.text(), /HSK 2.0/);
  assert.match(ui.text(), /Listening and reading practice/);
  assert.match(ui.text(), /Free/);
  assert.doesNotMatch(ui.text(), /writing/i);
  await ui.press(/show all exams/i);
  assert.match(ui.text(), /Starter sample/);
});

test("the level query is honored without breaking a literal category route", async t => {
  for (const params of [{ level: "1" }, { category: "free-practice" }]) {
    const ui = await mount(t, "(tabs)/exams", params, { categories });
    assert.match(ui.text(), /Starter sample/);
    assert.doesNotMatch(ui.text(), /H50000/);
  }
});

test("the HSK index route preserves the web level parameter when it opens the tab", async t => {
  let destination;
  await screen(t, "hsk-exams/index", async () => ({}), {
    "expo-router": {
      useLocalSearchParams: () => ({ level: "3" }),
      Redirect: ({ href }) => { destination = href; return null; },
    },
  });
  assert.deepEqual(destination, { pathname: "/(tabs)/exams", params: { level: "3" } });
});

test("the exam overview uses real section counts, not the number of subject tags", async t => {
  const ui = await mount(t, "exam/[slug]/index", { slug: partial.slug }, { exam: partial, listening: null });
  assert.match(ui.text(), /HSK 2.0/);
  assert.match(ui.text(), /Listening and reading practice/);
  assert.match(ui.text(), /45 listening.*45 reading/i);
  assert.doesNotMatch(ui.text(), /Grammar|writing|Full paper/i);
});

test("a quiz opens as a quiz, without assigning an archived HSK edition", async t => {
  const exam = { ...sample, title: "Reading drill", examType: "READING_QUIZ" };
  const ui = await mount(t, "exam/[slug]/index", { slug: exam.slug }, { exam, listening: null });
  assert.ok(ui.button(/^Begin quiz$/));
  assert.doesNotMatch(ui.text(), /HSK 2\.0|timed exam/i);
});

test("quiz tabs reflect available checkpoints and fall back from a missing level", async t => {
  const ui = await mount(t, "quizzes/index", { level: "6" }, {
    checkpoints: [{ id: "first", title: "Introductions", hskLevel: 1, unitNumber: 1, duration: 5,
      lessonRange: "Lessons 1–4", questionCount: 8, subjects: ["Listening", "Reading"] }],
    skillDrills: [{ id: "drill", title: "Grammar", questionCount: 4, categoryName: "Daily life", isFree: true }],
  });
  assert.ok(ui.button(/^HSK 1$/));
  assert.ok(!ui.button(/^HSK 6$/));
  assert.match(ui.text(), /Introductions/);
  assert.match(ui.text(), /8 questions/i);
  await ui.press(/^Skill drills$/);
  assert.doesNotMatch(ui.text(), /Introductions/);
  assert.match(ui.text(), /Free/);
  await ui.press(/^Unit checkpoints$/);
  assert.match(ui.text(), /Introductions/);
});

test("the HSK Exams landing header shows the Mandario home wordmark without replacing the level back link", async t => {
  const routes = [];
  const landing = await mount(t, "(tabs)/exams", {}, {categories}, {
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({push: href => routes.push(href)}) },
  });
  const wordmark = landing.button(/^Mandario home$/);
  assert.ok(wordmark);
  assert.equal(wordmark.accessibilityRole, "link");
  await landing.press(/^Mandario home$/);
  assert.deepEqual(routes, ["/(tabs)"]);
  const level = await mount(t, "hsk-exams/[category]", {category: "level-5"}, {categories});
  assert.ok(!level.button(/^Mandario home$/));
  assert.ok(level.button(/^← Home$/));
});

test("the landing page opens a dedicated book without listing every paper", async t => {
  let open, destination;
  const ui = await mount(t, "(tabs)/exams", {}, {categories}, {
    "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: props => { open = props.onOpen; return null; } },
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({push: href => { destination = href; }}) },
  });
  assert.doesNotMatch(ui.text(), /Starter sample|H50000/);
  open(3);
  assert.deepEqual(destination, { pathname:"/hsk-exams/[category]",params:{category:"level-3"} });
});

test("the directory expands by six and routes to the learner's attempt or results", async t => {
  let destination;
  const exams = Array.from({length:8},(_,i)=>({...sample,id:String(i),title:"Paper "+i,slug:"paper-"+i}));
  const data = {categories:[{...categories[0],exams}],progressByExamId:{
    0:{status:"active",attemptId:"a"},1:{status:"completed",attemptId:"b",score:90}
  }};
  const ui = await mount(t,"hsk-exams/[category]",{category:"level-1"},data,{
    "expo-router": {useLocalSearchParams:()=>({category:"level-1"}),useRouter:()=>({push:href=>{destination=href;}})}
  });
  assert.doesNotMatch(ui.text(),/Paper 7/);
  await ui.press(/Show more exams/);
  assert.match(ui.text(),/Paper 7/);
  await ui.press(/Resume exam/);
  assert.deepEqual(destination,{pathname:"/exam/[slug]/attempt",params:{slug:"paper-0",attemptId:"a"}});
  await ui.press(/Review results/);
  assert.deepEqual(destination,{pathname:"/results/[attemptId]",params:{attemptId:"b"}});
  await ui.press(/Show fewer/);
  assert.doesNotMatch(ui.text(),/Paper 7/);
});

test("HSK 6 checkpoints are ordered by unit, not counted as mock papers, and open as quizzes", async t => {
  const paper = { ...partial, title: "H61000", hskLevel: 6, slug: "hsk-6-h61000", subjects: ["Listening", "Reading"] };
  const units = [1, 10, 2].map(unit => ({
    ...sample, id: String(unit), title: `HSK 6 Unit ${unit} Checkpoint`,
    slug: `hsk-6-unit-${unit}-checkpoint`, hskLevel: 6, examType: "READING_QUIZ", duration: 5, questionCount: 12,
  }));
  const ui = await mount(t, "(tabs)/exams", { level: "6" }, {
    categories: [{ ...categories[1], exams: [paper, ...units] }],
  });
  assert.match(ui.text(), /Showing 1 of 1/);
  assert.match(ui.text(), /Skill quizzes \(3\)/);
  assert.match(ui.text(), /Unit 1 Checkpoint.*Unit 2 Checkpoint.*Unit 10 Checkpoint/);
  const exam = units[1];
  const overview = await mount(t, "exam/[slug]/index", { slug: exam.slug }, { exam, listening: null });
  assert.ok(overview.button(/^Begin quiz$/));
  assert.doesNotMatch(overview.text(), /HSK 2\.0|timed exam/i);
});
