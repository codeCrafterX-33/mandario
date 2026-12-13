import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";

const lesson = {
  slug: "greeting", trackId: "hsk-1", title: "First greeting", number: 1, chinese: "你好", pinyin: "nǐ hǎo",
  subtitle: "First words", goals: ["Say 你好 to someone."],
  words: [{ hanzi: "你", pinyin: "nǐ", meaning: "you", example: { zh: "你好", pinyin: "nǐ hǎo", en: "Hello" } }],
  grammar: [{ id: "g1", title: "Greetings", summary: "Greet friends", watchOut: "Use 您 with elders.", examples: [] }],
  phonetics: { tipTitle: "Third tone", tipBody: "Dip your voice." },
  pattern: { formula: "你 + 好", noteBody: "A simple greeting." },
  phrases: [{ chinese: "您好", pinyin: "nín hǎo", english: "Hello politely" }],
};
const bookmark = "mandario:revision-bookmark:learner:greeting";
async function mount(t, storage = new Map(), params = {}) {
  const routes = [];
  const ui = await screen(t, "learn/revision/[slug]", async url => {
    if (url === "/api/mobile/revision") return { series: [] };
    return {
      lesson, glossary: { 你好: "nǐ hǎo", 您: "nín" },
      supplement: [{ hanzi: "您好", pinyin: "nín hǎo", meaning: "polite hello" }],
      grammarIllustrations: [{ detail: { src: "hello.webp", alt: "Friends greet", captions: [] } }],
    };
  }, {
    "@react-native-async-storage/async-storage": {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, value) => storage.set(key, value),
      removeItem: async key => storage.delete(key),
    },
    "expo-router": { useLocalSearchParams: () => ({ slug: lesson.slug, ...params }), useRouter: () => ({
      replace: route => routes.push(route), push: route => routes.push(route), canGoBack: () => false,
    }) },
    "@/features/learn/RevisionWebReader": { RevisionWebReader: () => null },
    "react-native": { PanResponder: { create: listeners => ({ panHandlers: listeners }) } },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 24, bottom: 20, left: 0, right: 0 }) },
    "lucide-react-native": { Volume2: () => null, Bookmark: () => null, ChevronLeft: () => null, ChevronRight: () => null, ChevronsUp: () => null, ChevronsDown: () => null, Hand: () => null, X: () => null },
    "react-native-svg": { __esModule: true, default: () => null, Defs: () => null, Rect: () => null, Stop: () => null, LinearGradient: () => null, Path: () => null },
  }, {
    "@/features/learn/RevisionBookShell": "../src/features/learn/RevisionBookShell.tsx",
    "@/features/learn/RevisionReader": "../src/features/learn/RevisionReader.tsx",
  });
  return { ...ui, storage, routes };
}

test("book opens, turns and swipes, jumps to any section, and resumes a legacy bookmark", async t => {
  const ui = await mount(t, new Map([[bookmark, "grammar-g1"]]));
  assert.doesNotMatch(ui.text(), /Greet friends/);
  await ui.press(/Resume bookmark/);
  assert.match(ui.text(), /Greet friends/);
  assert.match(ui.text(), /您 \(nín\)/);
  assert.ok(ui.all("image").some(image => image.accessibilityLabel === "Friends greet"));
  await ui.press(/^Previous page$/);
  assert.match(ui.text(), /polite hello/);
  await ui.press(/^Hear 你$/);
  assert.equal(ui.plays.at(-1).text, "你");
  await ui.press(/^Bookmark page$/);
  assert.equal(ui.storage.get(bookmark), "words-你");
  await ui.press(/^Close book$/);
  await ui.press(/^Open book: First greeting$/);
  assert.match(ui.text(), /polite hello/);
  await ui.press(/^Previous page$/);
  assert.match(ui.text(), /你好 \(nǐ hǎo\)/);
  const leaf = ui.all("view").find(view => view.onPanResponderRelease);
  await act(async () => leaf.onPanResponderRelease({}, { dx: -70, dy: 2 }));
  assert.match(ui.text(), /polite hello/);
  await ui.press(/^Contents$/);
  await ui.press(/^Your lesson recap$/);
  assert.match(ui.text(), /in a sentence of your own/);
  assert.ok(!ui.button(/^Next page$/));
  await ui.press(/^Reading mode$/);
  await ui.press(/^Exit reading mode$/);
  assert.match(ui.text(), /in a sentence of your own/);
});

test("a bookmark for an old edition cannot break the cover, and the study reminders are navigable", async t => {
  const ui = await mount(t, new Map([[bookmark, "obsolete"]]));
  assert.ok(!ui.button(/Resume bookmark/));
  await ui.press(/^Open book: First greeting$/);
  for (const [section, content] of [["Pronunciation reminder", "Dip your voice"], ["Sentence pattern", "A simple greeting"], ["Useful phrases", "Hello politely"]]) {
    await ui.press(/^Contents$/);
    await ui.press(new RegExp("^" + section + "$"));
    assert.ok(ui.text().includes(content));
  }
  await ui.press(/^Hear 您好$/);
  assert.equal(ui.plays.at(-1).text, "您好");
  await ui.press(/^Bookmark page$/);
  await ui.press(/^Bookmark page$/);
  assert.equal(ui.storage.has(bookmark), false);
});


test("the revision cover shows the course and opens to the first study page like web", async t => {
  const ui = await mount(t);
  assert.match(ui.text(), /Mandario HSK 1 · Lesson 1/);
  assert.ok(ui.button(/^Practise$/));
  assert.ok(ui.button(/^Write a study note$/));
  await ui.press(/^Open book: First greeting$/);
  assert.match(ui.text(), /What to remember/);
  assert.match(ui.text(), /Say 你好/);
  assert.match(ui.text(), /Page 1 of/);
  assert.equal(ui.button(/^Previous page$/), undefined);
  await ui.press(/^Hide book toolbar$/);
  assert.equal(ui.button(/^Contents$/), undefined);
  await ui.press(/^Show book toolbar$/);
  assert.ok(ui.button(/^Contents$/));
  await ui.press(/^Hide controls$/);
  assert.equal(ui.button(/^Next page$/), undefined);
  await ui.press(/^Show controls$/);
  await ui.press(/^Next page$/);
  assert.match(ui.text(), /Key vocabulary/);
  await ui.press(/^Reading mode$/);
  await ui.press(/^Exit reading mode$/);
  assert.match(ui.text(), /Key vocabulary/);
});

test("the explicit revision return link restores the originating activity on a cold open", async t => {
  const ui = await mount(t, new Map(), { fromLesson: "1", returnActivity: "lesson-pattern" });
  await ui.press(/^Back to lesson$/);
  assert.deepEqual(ui.routes, [{ pathname: "/learn/[slug]", params: { slug: lesson.slug, activity: "lesson-pattern" } }]);
});

test("an old bookmarked title page maps to the new first study page", async t => {
  const ui = await mount(t, new Map([[bookmark, "intro"]]));
  await ui.press(/^Open book: First greeting$/);
  assert.match(ui.text(), /What to remember/);
  assert.equal(ui.button(/^Bookmark page$/).accessibilityState.selected, true);
});
