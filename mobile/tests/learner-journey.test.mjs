import { act } from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readdirSync, readFileSync } from "node:fs";
import { hskTrackIds } from "../../lib/chinese-course-types.ts";
import * as webPlacement from "../../lib/placement.ts";
import * as lessonResume from "../src/features/learn/lessonResume.ts";
import * as writing from "../../lib/lesson-writing-session.ts";
import * as dialogue from "../../lib/dialogue-words.ts";
import * as pinyin from "../../lib/pinyin-typing.ts";
import * as courseRoutes from "../src/features/learn/courseRoutes.ts";
import { loadModule, screen } from "./study-screen-host.mjs";

// Exercise the shipped JSON, GET handlers and native screens together. The mobile
// job installs Expo only, so supply the catalogue from the same authored files.
function lessonsFor(trackId) {
  const dir = new URL("../../content/course/" + trackId + "/lessons/", import.meta.url);
  return readdirSync(dir).filter(name => /^lesson-\d+\.json$/.test(name)).sort()
    .map(name => ({ ...JSON.parse(readFileSync(new URL(name, dir), "utf8")), trackId }));
}
const courseTracks = Object.fromEntries(hskTrackIds.map(id => [id, { lessons: lessonsFor(id) }]));
const practice = loadModule("../../lib/course-practice.ts", { "./chinese-course": { courseTracks, hskTrackIds } });
const mobileApi = {
  requireMobileUserId: async () => "learner", mobileJson: data => Response.json(data),
  mobileErrorResponse: error => { throw error; },
};
const placement = loadModule("../../app/api/mobile/placement/route.ts", {
  "@/lib/course-practice": practice, "@/lib/mobile-api": mobileApi, "@/lib/placement": webPlacement,
});
const match = value => new RegExp("^" + value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$");

async function mountPlacement(t, failOnce = false) {
  const destinations = [];
  const data = await (await placement.GET()).json();
  const ui = await screen(t, "learn/placement", async (path, options) => {
    assert.equal(path, "/api/mobile/placement");
    assert.equal(options.token, "session-test");
    if (failOnce) { failOnce = false; throw new Error("offline"); }
    return data;
  }, { "expo-router": { useRouter: () => ({ replace: route => destinations.push(route) }) } });
  async function answer(item, correct) {
    assert.ok(ui.text().includes(item.sentence));
    assert.ok(!ui.button(/check and continue/i));
    const option = item.choices.find(c => c.correct === correct);
    await ui.press(match(option.text + (option.pinyin ?? "")));
    await ui.press(/check and continue/i);
  }
  return { ...ui, data, destinations, answer };
}

test("Learn opens placement, uses web decisions and starts at the first missed lesson", async t => {
  const paths = [];
  const library = await screen(t, "(tabs)/learn", async path => {
    assert.equal(path, "/api/learn/progress");
    return { userId: "learner", progress: {} };
  }, {
    "expo-router": { useRouter: () => ({ push: target => paths.push(target) }), useLocalSearchParams: () => ({}) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
    "@/features/learn/courseRoutes": courseRoutes, "@/features/learn/CourseTools": { CourseTools: () => null },
    "@/features/learn/ContinueLearning": { ContinueLearning: () => null },
    "@/features/learn/CourseChooser": { CourseChooser: () => null },
    "@/features/learn/useCourseLibrary": { useCourseLibrary: () => ({}) },
  });
  await library.press(/find my HSK level/i);
  assert.deepEqual(paths, ["/learn/placement"]);

  const ui = await mountPlacement(t);
  const [first, second] = ui.data.stages;
  assert.equal(ui.data.threshold, webPlacement.placementThreshold);
  assert.equal(webPlacement.placementDecision([true, true]), "advance");
  await ui.answer(first.items[0], true);
  await ui.answer(first.items[1], true);
  assert.match(ui.text(), /HSK 2/);
  await ui.answer(second.items[0], true);
  await ui.answer(second.items[1], false);
  await ui.answer(second.items[2], false);
  assert.ok(ui.text().includes(second.items[1].lessonTitle));
  await ui.press(/start recommended lesson/i);
  assert.deepEqual(ui.destinations, [{ pathname: "/learn/[slug]", params: { slug: second.items[1].slug } }]);
});

for (const missed of [false, true]) {
  test("Placement resolves the final HSK stage with " + (missed ? "a split pair" : "no mistakes"), async t => {
    const ui = await mountPlacement(t);
    for (const stage of ui.data.stages) {
      await ui.answer(stage.items[0], !missed);
      await ui.answer(stage.items[1], true);
      if (missed) await ui.answer(stage.items[2], true);
    }
    const items = ui.data.stages.at(-1).items;
    await ui.press(/start recommended lesson/i);
    assert.equal(ui.destinations[0].params.slug, (missed ? items[0] : items.at(-1)).slug);
  });
}

test("Placement gives learners an animated tutor on questions and celebrates the recommendation", async t => {
  const ui = await mountPlacement(t);
  assert.equal(ui.all("mascot").length, 1, "Logan should be shown during the diagnostic");
  assert.notEqual(ui.all("mascot")[0].celebrate, true);
  const { items } = ui.data.stages[0];
  await ui.answer(items[0], false);
  await ui.answer(items[1], false);
  assert.equal(ui.all("mascot").length, 0, "The spoken recommendation includes the mascot in its bubble");
  const advice = ui.all("message");
  assert.equal(advice.length, 1);
  assert.equal(advice[0].celebrate, true, "Logan should clap at the recommendation");
  assert.match(advice[0].message, /Based on your answers/);
});

test("Placement can recover offline and two misses end a level without a third question", async t => {
  const ui = await mountPlacement(t, true);
  await ui.press(/try again/i);
  const { items } = ui.data.stages[0];
  await ui.answer(items[0], false);
  await ui.answer(items[1], false);
  await ui.press(/start recommended lesson/i);
  assert.equal(ui.destinations[0].params.slug, items[0].slug);
});

const [lesson, next] = lessonsFor("elementary-1");
const step = kind => lesson.steps.find(item => item.kind === kind);
const icon = () => null;
globalThis.requestAnimationFrame = callback => callback();

async function mountLesson(t, kind, initial = [], stored = null, connection = {}) {
  const destinations = [];
  const completedSteps = [...initial];
  const route = loadModule("../../app/api/mobile/courses/[slug]/route.ts", {
    "@/lib/mobile-api": mobileApi,
    "@/lib/published-unit-checkpoint": { publishedUnitCheckpoint: async () => null },
    "@/lib/published-character-lab": { characterLabLessonIds: () => [] },
    "@/lib/lesson-character-drills": { lessonCharacterDrills: () => ({words: {}}) },
    "@/lib/published-course-reader": {
      getPublishedLessonAndNext: async slug => slug === lesson.slug ? { lesson, nextLesson: next } : undefined,
    },
    "@/lib/prismadb": { prismadb: {
      courseLessonProgress: { findUnique: async () => ({ completedSteps }) }, savedCourseWord: { findMany: async () => [] },
    } },
  });
  const params = { slug: lesson.slug, from: "books", activity: kind && step(kind).id };
  const fetch = async (path, { body, token }) => {
    assert.equal(token, "session-test");
    if (path === "/api/mobile/courses/" + lesson.slug) {
      return (await route.GET(null, { params: Promise.resolve(params) })).json();
    }
    if (path.startsWith("/api/learn/audio?")) {
      const search = new URL(path, "https://example.test").searchParams;
      assert.equal(search.get("track"), "elementary-1");
      if (search.get("text") === lesson.exercises.find(e => e.kind === "listening").audioText) throw new Error("offline");
      return { url: "https://example.test/lesson.mp3" };
    }
    assert.equal(path, "/api/learn/progress");
    if (body.type === "step" && connection.offline) throw new Error("offline");
    if (body.type === "step") completedSteps.push(body.stepId);
    return { synced: true, completedSteps: [...completedSteps] };
  };
  const ui = await screen(t, "learn/[slug]", fetch, {
    "react-native": { AppState: { addEventListener(event, listener) {
      connection.listener = listener;
      return { remove() { delete connection.listener; } };
    } } },
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({ replace: route => destinations.push(route) }) },
    "@react-native-async-storage/async-storage": { getItem: async () => stored, setItem: async () => {} },
    "lucide-react-native": { Check: icon, Bookmark: icon, Volume2: icon },
    "react-native-svg": { default: icon, Path: icon, __esModule: true },
    "@/features/learn/lessonResume": lessonResume,
    "../../../../lib/lesson-writing-session": writing,
    "../../../../lib/dialogue-words": dialogue,
    "../../../../lib/pinyin-typing": pinyin,
  }, { "@/features/learn/LessonStepView": "../src/features/learn/LessonStepView.tsx" });
  return { ...ui, completedSteps, destinations };
}

test("Native dialogue switches to the second scene with its setting, lines and recording", async t => {
  const ui = await mountLesson(t, "dialogue");
  for (const scene of lesson.texts) {
    await ui.press(match(scene.title));
    assert.ok(ui.text().includes(scene.setting));
    for (const line of scene.lines) assert.ok(ui.text().includes(line.chinese));
  }
  const line = lesson.texts[1].lines[0];
  await ui.press(new RegExp(line.chinese));
  const { text, url, onFinished } = ui.plays.at(-1);
  assert.deepEqual({ text, url }, { text: line.chinese, url: "https://example.test/lesson.mp3" });
  assert.equal(typeof onFinished, "function");
});

test("The workbook shows real blanks, plays listening and speaker prompts, and reveals answers only after success", async t => {
  const ui = await mountLesson(t, "exercises");
  for (const [index, exercise] of lesson.exercises.entries()) {
    const answer = exercise.options[exercise.answer].text;
    assert.ok(ui.text().includes(exercise.prompt));
    if (exercise.kind === "fill-blank") {
      assert.ok(ui.text().includes(exercise.sentenceBefore + "___" + exercise.sentenceAfter));
    } else if (exercise.kind === "listening") {
      assert.ok(!ui.text().includes(exercise.audioText));
      assert.ok(!ui.text().includes(exercise.englishHint));
      await ui.press(/play listening prompt/i);
      assert.equal(ui.plays.at(-1).text, exercise.audioText);
      if (index === 2) assert.equal(ui.plays.at(-1).url, undefined);
      await ui.press(match(exercise.options.find((_, i) => i !== exercise.answer).text));
      assert.ok(!ui.text().includes(exercise.audioText));
      assert.ok(!ui.button(/next exercise/i));
    } else {
      assert.ok(ui.text().includes(exercise.speakerLine));
      await ui.press(/hear speaker A/i);
      assert.equal(ui.plays.at(-1).text, exercise.speakerLine);
    }
    await ui.press(match(answer));
    if (exercise.kind === "fill-blank") {
      const sentence = exercise.sentenceBefore + answer + exercise.sentenceAfter;
      assert.ok(ui.text().includes(sentence));
      await ui.press(/hear complete sentence/i);
      assert.equal(ui.plays.at(-1).text, sentence);
    }
    if (exercise.kind === "listening") assert.ok(ui.text().includes(exercise.audioText));
    await ui.press(/next exercise|finish exercises/i);
  }
  assert.match(ui.text(), /exercises complete/i);
});

async function passCheckpoint(ui) {
  for (const question of lesson.questions) {
    await ui.press(match(question.options[question.answer].text));
    await ui.press(/next situation|collect your mission stamp/i);
  }
}

test("A standalone checkpoint returns to the first uncollected stamp, not the next lesson", async t => {
  const ui = await mountLesson(t, "challenge", [lesson.steps[0].id]);
  await passCheckpoint(ui);
  assert.deepEqual(ui.completedSteps, [lesson.steps[0].id, step("challenge").id]);
  assert.doesNotMatch(ui.text(), /completed this lesson|start next lesson/i);
  await ui.press(match("Continue: " + lesson.steps[1].title + " →"));
  assert.ok(ui.text().includes(lesson.steps[1].intro));
});

test("Reopening a partial lesson from the shelf does not restart an already passed checkpoint", async t => {
  const stamps = [lesson.steps[0].id, step("challenge").id];
  const stored = JSON.stringify({ activity: step("challenge").id, stamps });
  const ui = await mountLesson(t, undefined, stamps, stored);
  assert.ok(ui.text().includes(lesson.steps[1].intro));
  assert.ok(!ui.button(/start next lesson/i));
  const direct = await mountLesson(t, "challenge", stamps, stored);
  assert.ok(direct.text().includes(lesson.questions[0].prompt));
});

test("Lesson bookmarks refresh the word bank, vocabulary and Home after each change", async t => {
  const ui = await mountLesson(t, "words");
  const keys = ["mobile-bootstrap", "mobile-word-bank", "mobile-vocabulary", "mobile-courses"];
  const word = lesson.words[0].hanzi;
  for (const label of ["Save " + word + " to Word Bank", "Remove " + word + " from Word Bank"]) {
    for (const key of keys) ui.client.setQueryData([key, "learner"], {});
    await ui.press(match(label));
    for (const key of keys) assert.equal(ui.client.getQueryState([key, "learner"]).isInvalidated, true, key);
  }
});

test("Normal progression stamps every activity once, refreshes Home and launches the next book lesson", async t => {
  const ui = await mountLesson(t);
  const home = ["mobile-bootstrap", "learner"];
  ui.client.setQueryData(home, { nextAction: {} });
  for (const item of lesson.steps.slice(0, -1)) {
    if (item.kind === "grammar") {
      // The visible reading is interleaved with Hanzi; the label preserves the whole intro.
      assert.ok(ui.all("view").some(v => v.accessible && v.accessibilityLabel === item.intro));
      assert.match(ui.text(), /why nǐ 你 hǎo 好 sounds like ní hǎo, and how qǐng 请 works\./);
    } else {
      assert.ok(ui.text().includes(item.intro));
    }
    assert.ok(!ui.button(/start next lesson/i));
    await ui.press(/I practised this/i);
  }
  await passCheckpoint(ui);
  assert.deepEqual(ui.completedSteps, lesson.steps.map(item => item.id));
  assert.equal(ui.client.getQueryState(home).isInvalidated, true);
  await ui.press(/start next lesson/i);
  assert.deepEqual(ui.destinations, [{ pathname: "/learn/[slug]", params: { slug: next.slug, from: "books" } }]);
});

test("A pending lesson stamp retries on foreground and stops after acknowledgement", async t => {
  const connection = { offline: true };
  const stamps = [lesson.steps[0].id];
  const ui = await mountLesson(t, undefined, [], JSON.stringify({ stamps }), connection);
  assert.ok(ui.button(/retry saving/i));
  connection.offline = false;
  await act(async () => connection.listener("background"));
  assert.deepEqual(ui.completedSteps, []);
  await act(async () => connection.listener("active"));
  assert.deepEqual(ui.completedSteps, stamps);
  assert.equal(connection.listener, undefined);
  assert.match(ui.text(), /Progress synced to your account/);
});
