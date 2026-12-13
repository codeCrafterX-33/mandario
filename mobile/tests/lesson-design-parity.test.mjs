import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React, { act } from "react";
import * as resume from "../src/features/learn/lessonResume.ts";
import { screen } from "./study-screen-host.mjs";

const lesson = { ...JSON.parse(readFileSync(new URL("../../content/course/hsk-1/lessons/lesson-02.json", import.meta.url), "utf8")), trackId: "hsk-1" };
const pattern = lesson.steps.find(step => step.kind === "pattern");
globalThis.requestAnimationFrame = listener => listener();

async function open(t, storage = new Map()) {
  const destinations = [];
  const calls = [];
  const ui = await screen(t, "learn/[slug]", async (path, opts) => {
    calls.push([path, opts]);
    if (path === "/api/mobile/courses/" + lesson.slug) return {
      lesson, savedWords: [], completedSteps: lesson.steps.slice(0, 3).map(s => s.id),
    };
    if (path === "/api/learn/progress") return { synced: true };
    if (path.startsWith("/api/learn/audio?")) return { url: "https://example.test/lesson.mp3" };
    throw new Error(path);
  }, {
    "expo-router": {
      useLocalSearchParams: () => ({ slug: lesson.slug, activity: pattern.id }),
      useRouter: () => ({ push: route => destinations.push(route), replace: route => destinations.push(route) }),
    },
    "@react-native-async-storage/async-storage": {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => { storage.set(key, value); },
    },
    "@/features/learn/lessonResume": resume,
    "@/features/learn/LessonStepView": {
      LessonStepView({ step, onAudioPrompt }) {
        React.useEffect(() => {
          if (step.kind === "pattern") onAudioPrompt?.({ text: "他是学生。" });
        }, [step.id, onAudioPrompt]);
        return null;
      },
    },
  });
  return { ...ui, calls, destinations };
}

test("HSK lesson shows the web study controls and remembers the reading preferences", async t => {
  const storage = new Map();
  const ui = await open(t, storage);
  assert.ok(ui.button(/^Standard text size$/));
  assert.ok(ui.button(/^Large text size$/));
  assert.ok(ui.button(/^Extra large text size$/));
  assert.ok(ui.button(/^Pinyin: On$/));
  assert.ok(ui.button(/^Try Pinyin Off/));
  await ui.press(/^Extra large text size$/);
  const maxSize = ui.button(/^Extra large text size$/);
  assert.equal(maxSize.accessibilityState.selected, true);
  await ui.press(/^Try Pinyin Off/);
  assert.equal(ui.button(/^Pinyin: Off$/).accessibilityState.checked, false);
  const reopened = await open(t, storage);
  assert.equal(reopened.button(/^Extra large text size$/).accessibilityState.selected, true);
  assert.ok(reopened.button(/^Pinyin: Off$/));
});

test("HSK lesson keeps the saved stamps and explicit activity while providing the web notebook routes", async t => {
  const ui = await open(t);
  assert.match(ui.text(), /MANDARIO HSK 1 · UNIT 1 · LESSON 2/);
  assert.ok(ui.all("view").some(v => v.accessibilityLabel === "3 of 9 stamps"));
  const trigger = /^Activity 4 of 9 · Describe who people are$/;
  assert.equal(ui.button(trigger).accessibilityState.expanded, false);
  assert.equal(ui.button(/^At the study table$/), undefined);
  assert.equal(ui.text().match(/Lesson revision/g)?.length, 1);
  await ui.press(trigger);
  assert.equal(ui.button(trigger).accessibilityState.expanded, true);
  assert.ok(ui.button(/^Describe who people are$/).accessibilityState.selected);
  assert.ok(ui.button(/^At the study table$/));
  assert.match(ui.button(/^People & question words$/).accessibilityValue.text, /stamp collected/i);
  assert.doesNotMatch(ui.button(/^Describe who people are$/).accessibilityValue.text, /stamp collected/i);
  await ui.press(/^Close activities$/);
  assert.equal(ui.button(trigger).accessibilityState.expanded, false);
  await ui.press(/^Lesson revision/);
  await ui.press(/^Write a study note/);
  await ui.press(/^Mandario HSK 1$/);
  assert.deepEqual(ui.destinations.map(x => x.pathname), ["/learn/revision/[slug]", "/profile/notes", "/learn/books"]);
  assert.deepEqual(ui.destinations[0].params, { slug: lesson.slug, fromLesson: "1", returnActivity: pattern.id });
  assert.equal(ui.destinations[2].params.track, "hsk-1");
  assert.ok(ui.calls.every(([, opts]) => opts?.body?.type !== "step"));
});

test("pattern audio is docked, keeps its speed when minimized, and uses the selected HSK lesson track", async t => {
  const ui = await open(t);
  await ui.press(/^0.8x$/);
  await ui.press(/^Minimize audio player$/);
  assert.equal(ui.button(/^Hear it in Chinese$/), undefined);
  await ui.press(/^Open audio player$/);
  assert.equal(ui.button(/^0.8x$/).accessibilityState.selected, true);
  await ui.press(/^Hear it in Chinese$/);
  assert.equal(ui.plays[0].url, "https://example.test/lesson.mp3");
  assert.equal(ui.plays[0].rate, 0.8);
  assert.equal(ui.plays[0].text, "他是学生。");
  const audioPath = ui.calls.find(([path]) => path.startsWith("/api/learn/audio?"))[0];
  assert.equal(new URL(audioPath, "https://example.test").searchParams.get("track"), "hsk-1");
  await act(async () => ui.plays[0].onStarted?.());
  assert.match(ui.text(), /Played 1 time/);
  await ui.press(/^Activity 4 of 9/);
  await ui.press(/^At the study table$/);
  assert.equal(ui.button(/^Hear it in Chinese$/), undefined);
});
