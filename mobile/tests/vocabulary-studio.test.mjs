import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import * as typing from "../../lib/pinyin-typing.ts";
import { screen } from "./study-screen-host.mjs";
import * as savedWords from "../src/features/vocabulary/savedWords.ts";
import * as quiz from "../../lib/vocabulary-quiz.ts";

const native = (params = {}, push = () => {}) => ({
  "@react-native-async-storage/async-storage": { getAllKeys: async () => [], setItem: async () => {}, removeItem: async () => {} },
  "@/features/vocabulary/savedWords": savedWords,
  "../../../lib/vocabulary-quiz": quiz,
  "../../../lib/pinyin-typing": typing,
  "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({ push, back() {} }) },
  "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
  "lucide-react-native": { Volume2: () => null, Bookmark: () => null, Trash2: () => null },
  "react-native-reanimated": {
    default: { View: ({ children }) => children }, __esModule: true, useSharedValue: value => ({ value }),
    useAnimatedStyle: () => ({}), interpolate: () => 0, withSpring: v => v,
  },
});
const card = { id: "six", hskLevel: 2, hanzi: "已经", pinyin: "yǐjīng", english: "already", trackId: "hsk-2", lessonNumber: 6,
  progress: { masteryLevel: 0, nextReviewAt: "2020-01-01T00:00:00Z" } };
const fresh = { ...card, id: "new", hanzi: "早上", pinyin: "zǎoshang", english: "morning", progress: null };
const response = { items: [card, fresh], savedWords: [{hanzi:card.hanzi, pinyin:card.pinyin, meaning:card.english}],
  decks: [{number: 6, title:"At home"}, {number: 7, title:"At school"}], previewMode: false };

test("a slow deck keeps the toolbar and switches the placeholder to the chosen study mode", async t => {
  const request = Promise.withResolvers();
  const ui = await screen(t, "(tabs)/vocabulary", () => request.promise, native());
  assert.deepEqual(ui.busyLabels(), ["Loading flashcards"]);
  assert.ok(ui.all("input").some(input => input.accessibilityLabel === "Search vocabulary"));
  await ui.press(/^Quick Quiz$/);
  assert.deepEqual(ui.busyLabels(), ["Loading quick quiz"]);
  await act(async () => request.resolve(response));
  assert.deepEqual(ui.busyLabels(), []);
  assert.match(ui.text(), /已经/);
});

test("saved words and progress never flash an empty state before their first response", async t => {
  for (const [route, label, empty] of [
    ["vocabulary/word-bank", "Loading your saved words", /Bookmark words/],
    ["vocabulary/progress", "Loading vocabulary progress", /0 tracked words/],
  ]) {
    const request = Promise.withResolvers();
    const ui = await screen(t, route, () => request.promise, native());
    assert.deepEqual(ui.busyLabels(), [label]);
    assert.doesNotMatch(ui.text(), empty);
    await act(async () => request.resolve({ items: [], savedWords: [] }));
    assert.deepEqual(ui.busyLabels(), []);
    assert.match(ui.text(), empty);
  }
});

test("the lesson handoff keeps its deck, browsing and searching never rates, Saved/New respect a prior miss", async t => {
  const reads = [];
  const ui = await screen(t,"(tabs)/vocabulary", async (url,opts) => {
    assert.notEqual(opts.method,"POST");
    reads.push(url);
    return response;
  },native({track:"hsk-2",lesson:"6"}));
  assert.match(reads[0],/track=hsk-2&lesson=6/);
  assert.match(ui.text(),/已经/);
  await ui.press(/Next flashcard/);
  assert.match(ui.text(),/早上/);
  await ui.press(/Previous flashcard/);
  assert.match(ui.text(),/已经/);
  await ui.press(/^New$/);
  assert.doesNotMatch(ui.text(),/已经/);
  assert.match(ui.text(),/早上/);
  await ui.press(/^Saved$/);
  assert.match(ui.text(),/已经/);
  assert.doesNotMatch(ui.text(),/早上/);
  await ui.press(/^All words$/);
  await act(async () => ui.all("input")[0].onChangeText("zaoshang"));
  assert.match(ui.text(),/早上/);
  assert.doesNotMatch(ui.text(),/已经/);
  await ui.press(/^Lesson 7$/);
  assert.match(reads.at(-1),/track=hsk-2&lesson=7/);
});

test("Quick Quiz uses web options and records one answer even when its due card leaves the deck", async t => {
  const posts = [];
  const ui = await screen(t,"(tabs)/vocabulary", async (url,opts) => {
    if (opts.method !== "POST") return posts.length ? {...response,items:[fresh]} : response;
    posts.push(opts.body);
    return {operationId: opts.body.operationId, progress:{masteryLevel:0}};
  },native({due:"1"}));
  await ui.press(/^Quick Quiz$/);
  const choices = quiz.buildVocabularyQuizOptions(card,response.items,response.items);
  for (const option of choices.options) assert.ok(ui.button(new RegExp("^"+option+"$")));
  await ui.press(/^morning$/);
  assert.equal(posts.length,1);
  assert.equal(posts[0].vocabularyId, card.id);
  assert.equal(posts[0].correct,false);
  assert.match(ui.text(),/correct answer is .already/i);
  assert.ok(!ui.button(/^already$/));
  await ui.press(/^Next question$/);
  assert.match(ui.text(),/早上/);
  assert.equal(posts.length,1);
});

test("Word Bank saved-word flips and typed recall share the web tone rules, no mastery write", async t => {
  const ui = await screen(t,"vocabulary/word-bank", async (_,opts) => {
    assert.notEqual(opts.method,"POST");
    return response;
  }, native());
  await ui.press(/^Flip cards$/);
  assert.doesNotMatch(ui.text(),/already/);
  await ui.press(/Reveal all/);
  assert.match(ui.text(),/already/);
  await ui.press(/Type Pinyin/);
  const type = value => act(async () => ui.all("input").find(i => i.accessibilityLabel.includes("Type pinyin")).onChangeText(value));
  await type("yi4 jing1");
  await ui.press(/^Check$/);
  assert.match(ui.text(),/Not quite/);
  assert.ok(!ui.button(/Finish drill/));
  await type("yi3 jing1");
  await ui.press(/^Check$/);
  assert.match(ui.text(),/Exact tones/);
  await ui.press(/Finish drill/);
  assert.match(ui.text(),/drill complete/i);
  await ui.press(/Drill saved words again/);
  await type("yijing");
  await ui.press(/^Check$/);
  assert.match(ui.text(),/Right syllables/);
});

test("progress includes retired history, excludes it from due, and links due study to the active scope", async t => {
  const paths = [];
  const ui = await screen(t,"vocabulary/progress", async url => {
    assert.match(url,/history=1/);
    return { ...response, items: [card, fresh, {...card,id:"old",hanzi:"古",archived:true,
      progress:{...card.progress, masteryLevel:5}}] };
  }, native({track:"hsk-2",lesson:"6"}, path=>paths.push(path)));
  assert.match(ui.text(),/2 tracked words/);
  assert.match(ui.text(),/1 due for review/);
  await ui.press(/^Mastered$/);
  assert.match(ui.text(),/古/);
  await ui.press(/^Due$/);
  assert.doesNotMatch(ui.text(),/古/);
  assert.match(ui.text(),/已经/);
  await ui.press(/Review due words/);
  assert.match(paths[0],/track=hsk-2&lesson=6&due=1/);
});
