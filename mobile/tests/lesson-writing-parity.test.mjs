import { act } from "react";
import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import * as resume from "../src/features/learn/lessonResume.ts";
import * as writing from "../../lib/lesson-writing-session.ts";
import * as dialogue from "../../lib/dialogue-words.ts";
import * as pinyin from "../../lib/pinyin-typing.ts";
import { screen } from "./study-screen-host.mjs";

const fixture = track => number => ({
  ...JSON.parse(readFileSync(new URL("../../content/course/" + track + "/lessons/lesson-" + String(number).padStart(2, "0") + ".json", import.meta.url), "utf8")),
  trackId: track,
});
const hsk6 = fixture("hsk-6")(40);
const hsk2 = fixture("hsk-2")(8);
const icon = () => null;
globalThis.requestAnimationFrame = callback => callback();

async function mount(t, lesson, kind, storage = new Map(), options = {}) {
  const paths = [];
  const ui = await screen(t, "learn/[slug]", async (path, { body }) => {
    if (path === "/api/mobile/courses/" + lesson.slug) return { lesson, savedWords: [], completedSteps: options.completed ?? [], ...options.data };
    if (path === "/api/learn/progress") return { synced: true, completedSteps: body.stepId ? [body.stepId] : [] };
    throw new Error("Unexpected request " + path);
  }, {
    "react-native": { AppState: { addEventListener: () => ({ remove() {} }) } },
    "expo-router": { useLocalSearchParams: () => ({ slug: lesson.slug, activity: lesson.steps.find(s => s.kind === kind).id }), useRouter: () => ({ push: route => paths.push(route) }) },
    "@react-native-async-storage/async-storage": { getItem: async key => storage.get(key) ?? null, setItem: async (key, value) => { storage.set(key, value); } },
    "lucide-react-native": { Check: icon, Bookmark: icon, Volume2: icon },
    "react-native-svg": { default: icon, Path: icon, __esModule: true },
    "@/features/learn/lessonResume": resume,
    "../../../../lib/lesson-writing-session": writing,
    "../../../../lib/dialogue-words": dialogue,
    "../../../../lib/pinyin-typing": pinyin,
  }, { "@/features/learn/LessonStepView": "../src/features/learn/LessonStepView.tsx" });
  return { ...ui, paths, type: async value => {
    const input = ui.all("input").find(v => v.accessibilityLabel === "Your response in Chinese");
    assert.ok(input);
    await act(async () => input.onChangeText(value));
  } };
}

test("HSK 6 timed writing hides the source while drafting and preserves the draft for revision", async t => {
  const ui = await mount(t, hsk6, "writing");
  assert.ok(!ui.text().includes(hsk6.writing.source));
  assert.ok(!ui.text().includes(hsk6.writing.model));
  await ui.press(/^Start timed reading$/);
  assert.ok(ui.text().includes(hsk6.writing.source));
  assert.ok(ui.text().includes("Reading time left"));
  await ui.press(/^Hide passage and start writing$/);
  assert.ok(!ui.text().includes(hsk6.writing.source));
  assert.ok(!ui.button(/^Compare with a model response$/));
  await ui.type("你好。ABC");
  assert.ok(ui.text().includes("2 Chinese characters"));
  await ui.press(/^Compare with a model response$/);
  assert.ok(ui.text().includes(hsk6.writing.source));
  assert.ok(ui.text().includes(hsk6.writing.model));
  assert.equal(ui.all("input").find(v => v.accessibilityLabel === "Your response in Chinese").editable, false);
  await ui.press(/^Revise my response$/);
  assert.equal(ui.all("input").find(v => v.accessibilityLabel === "Your response in Chinese").value, "你好。ABC");
  assert.ok(!ui.text().includes(hsk6.writing.source));
});

test("HSK 2 handwriting opens the matching level and lesson", async t => {
  const ui = await mount(t, hsk2, "characters");
  await ui.press(/^Practice strokes$/);
  assert.deepEqual(ui.paths, [{ pathname: "/learn/characters", params: { level: "2", lesson: hsk2.slug } }]);
});

test("lesson completion keeps web flashcard and checkpoint destinations scoped", async t => {
  const ui = await mount(t, hsk2, "characters", new Map(), {
    completed: hsk2.steps.map(s => s.id),
    data: { vocabularyDeckReady: true, unitCheckpoint: { slug: "unit-checkpoint", unitNumber: 2 } },
  });
  await ui.press(/Review this lesson.s flashcards/);
  await ui.press(/Take Unit 2 Checkpoint/);
  assert.deepEqual(ui.paths, [
    { pathname: "/vocabulary", params: { track: "hsk-2", lesson: "8" } },
    { pathname: "/exam/[slug]", params: { slug: "unit-checkpoint" } },
  ]);
});

test("reopening a writing exercise after both deadlines keeps work but does not restart the clock", async t => {
  const target = "mandario:lesson-writing:v1:learner:" + hsk6.slug;
  const storage = new Map([[target, JSON.stringify({ draft: "我的作文", session: { phase: "read", deadlineMs: Date.now() - 3_000_000 } })]]);
  const ui = await mount(t, hsk6, "writing", storage);
  assert.ok(ui.text().includes(hsk6.writing.model));
  assert.ok(!ui.text().includes("Reading time left"));
  const input = ui.all("input").find(v => v.accessibilityLabel === "Your response in Chinese");
  assert.equal(input.value, "我的作文");
  assert.equal(input.editable, false);
});

test("writing a new draft stores it separately from other learners", async t => {
  const key = "mandario:lesson-writing:v1:another-learner:" + hsk6.slug;
  const storage = new Map([[key, JSON.stringify({ draft: "不公开", session: { phase: "review" } })]]);
  const ui = await mount(t, hsk6, "writing", storage);
  await ui.press(/^Start timed reading$/);
  await ui.press(/^Hide passage and start writing$/);
  await ui.type("自己的作文");
  const saved = JSON.parse(storage.get("mandario:lesson-writing:v1:learner:" + hsk6.slug));
  assert.equal(saved.draft, "自己的作文");
  assert.equal(JSON.parse(storage.get(key)).draft, "不公开");
});

test("lesson dialogue can hide translations and conceal the learner turn until revealed", async t => {
  const ui = await mount(t, hsk2, "dialogue");
  const line = (hsk2.texts?.[0]?.lines ?? hsk2.dialogue).find(item => item.isLearnerTurn);
  assert.ok(ui.text().includes(line.english));
  await ui.press(/^English hints$/);
  assert.ok(!ui.text().includes(line.english));
  await ui.press(/^Role-play mode$/);
  assert.ok(!ui.text().includes(line.chinese));
  await ui.press(/say this line aloud/i);
  assert.ok(ui.text().includes(line.chinese));
});
