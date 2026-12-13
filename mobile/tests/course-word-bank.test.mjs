import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import * as courseRoutes from "../src/features/learn/courseRoutes.ts";
import * as savedWords from "../src/features/vocabulary/savedWords.ts";
import { screen } from "./study-screen-host.mjs";

const fixture = [
  { hanzi: "已经", pinyin: "yǐjīng", meaning: "already" },
  { hanzi: "茶", pinyin: "chá", meaning: "tea" },
];
const bankUrl = "/api/mobile/vocabulary?bank=1";
const none = () => null;
globalThis.requestAnimationFrame = callback => callback();

// Run the real books route, React Query, word mutation, Pinyin and playback hooks.
// Only native I/O, navigation, the API and the rest of the course artwork are doubles.
async function openBank(t, { track = "hsk-1", words = fixture, signedIn = true, readBank, audio, synced = true, reduced = true } = {}) {
  const routes = [], requests = [], writes = [], clips = [], animations = [];
  let collection = words;
  let blur;
  const ui = await screen(t, "learn/books", async (url, opts) => {
    requests.push(url);
    assert.equal(opts.token, "test");
    if (url === bankUrl) return readBank ? readBank() : { items: [], savedWords: collection, previewMode: false };
    if (url.startsWith("/api/learn/audio?")) return audio?.(opts.signal) ?? { url: "/test.mp3" };
    assert.equal(url, "/api/learn/progress");
    assert.equal(opts.method, "POST");
    writes.push(opts.body);
    if (synced) collection = collection.filter(w => w.hanzi !== opts.body.word.hanzi);
    return { synced };
  }, {
    "expo-router": { useLocalSearchParams: () => ({ track }), useRouter: () => ({ push: href => routes.push(href) }) },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({
      getToken: async () => "test", userId: signedIn ? "learner" : null,
      isSignedIn: signedIn, isConfigured: true, isLoaded: true,
    }) },
    "@/features/learn/useCourseLibrary": { useCourseLibrary: () => ({
      data: { tracks: [{ id: track, title: "Mandario", units: [], lessons: [{ slug: "one", number: 1, stepCount: 9 }] }] },
      study: {},
    }) },
    "@/features/learn/courseRoutes": courseRoutes,
    "@/features/learn/ContinueLearning": { ContinueLearning: none },
    "@/features/learn/BookShelfHero": { BookShelfHero: none },
    "@/features/learn/BookOverview": { coverArt: "/cover" },
    "@/features/learn/CourseTools": { CourseTools: none, CourseCharacterBanner: none },
    "@/features/learn/CourseRoadmap": { CourseStudyTools: none, CourseSyllabus: none },
    "@/features/learn/coursePage": { coursePage: (track, progress) => ({ lessons: track.lessons, progress }) },
    "@/features/vocabulary/savedWords": savedWords,
    "lucide-react-native": { X: none },
    "react-native-reanimated": {
      __esModule: true, default: { View: ({ children }) => children }, useReducedMotion: () => reduced,
      useSharedValue: value => React.useRef({ value }).current, useAnimatedStyle: read => read(),
      withTiming: (to, { duration }) => { animations.push([to, duration]); return to; },
    },
    "@react-navigation/native": { useFocusEffect: callback => React.useEffect(() => {
      blur = callback();
      return blur;
    }, [callback]) },
    "expo-speech": { speak() { assert.fail("recording unexpectedly fell back to speech"); } },
    "expo-audio": {
      setAudioModeAsync: async () => {},
      createAudioPlayer(source) {
        const clip = {
          source, playing: false, addListener(_, listener) { this.status = listener; return { remove() {} }; },
          setPlaybackRate(rate) { this.rate = rate; },
          play() {
            assert.ok(!clips.some(other => other.playing));
            this.playing = true;
            this.status({ playing: true });
          },
          pause() { this.playing = false; },
          remove() {},
        };
        clips.push(clip);
        return clip;
      },
    },
  }, {
    "@/audio/useMandarioAudio": "../src/audio/useMandarioAudio.ts",
    "@/features/learn/useLessonPlayback": "../src/features/learn/useLessonPlayback.ts",
    "@/features/learn/CourseWordBank": "../src/features/learn/CourseWordBank.tsx",
  });
  return { ...ui, routes, requests, clips, writes, animations, blur: () => act(async () => blur()) };
}

test("course bank keeps answers hidden until requested, reveals across pages, links all saved words", async t => {
  const ui = await openBank(t, { words: [...fixture, ...Array.from({ length: 9 }, (_, i) => ({
    hanzi: "词" + i, pinyin: "cí", meaning: "word " + i,
  }))] });
  assert.match(ui.text(), /My Word Bank · 11 saved words/);
  assert.doesNotMatch(ui.text(), /yǐjīng|already|word 8/);
  await ui.press(/Pinyin on front/);
  assert.match(ui.text(), /yǐjīng/);
  assert.doesNotMatch(ui.text(), /already/);
  await ui.press(/^茶, chá, reveal answer$/);
  assert.ok(ui.button(/^Hear “茶”$/));
  await ui.press(/^Reveal all$/);
  assert.match(ui.text(), /already/);
  await ui.press(/^Next →$/);
  assert.match(ui.text(), /Page 2 of 2/);
  assert.match(ui.text(), /word 8/);
  assert.ok(ui.button(/^Hear “词8”$/));
  await ui.press(/^Turn all back$/);
  await ui.press(/^← Prev$/);
  assert.doesNotMatch(ui.text(), /already/);
  await ui.press(/^Hide deck$/);
  assert.ok(!ui.button(/Hear “/));
  await ui.press(/^Open deck$/);
  assert.match(ui.text(), /yǐjīng/);
  await ui.press(/View all saved words/);
  assert.deepEqual(ui.routes, ["/vocabulary/word-bank"]);
  assert.deepEqual(ui.requests, [bankUrl]);
  assert.deepEqual(ui.animations, []);
});

test("card turns use the web timing and accessibility only names the exposed face", async t => {
  const ui = await openBank(t, { reduced: false });
  await ui.press(/^茶, reveal answer$/);
  assert.deepEqual(ui.animations.at(-1), [180, 280]);
  await ui.press(/^茶, chá, tea, hide answer$/);
  assert.deepEqual(ui.animations.at(-1), [0, 280]);
  assert.ok(ui.button(/^茶, reveal answer$/));
});

test("course drill accepts exact and unmarked pinyin, conceals answers and never records mastery", async t => {
  const ui = await openBank(t);
  await ui.press(/^Type Pinyin drill$/);
  assert.doesNotMatch(ui.text(), /yǐjīng/);
  assert.ok(!ui.button(/^Check$/));
  const type = text => act(async () => ui.all("input")[0].onChangeText(text));
  await type("yi4 jing1");
  await ui.press(/^Check$/);
  assert.match(ui.text(), /Not quite.*yǐjīng/);
  assert.ok(!ui.button(/Next saved word/));
  await type("yi3 jing1");
  assert.doesNotMatch(ui.text(), /yǐjīng/);
  await ui.press(/^Check$/);
  assert.match(ui.text(), /Exact tones!/);
  await ui.press(/Next saved word/);
  assert.equal(ui.all("input")[0].value, "");
  await type("cha");
  await act(async () => ui.all("input")[0].onSubmitEditing());
  assert.match(ui.text(), /Right syllables!/);
  await ui.press(/Finish drill/);
  assert.match(ui.text(), /Word bank drill complete!/);
  await ui.press(/Drill saved words again/);
  assert.match(ui.text(), /Saved word 1 \/ 2/);
  await type("yijing");
  await ui.press(/^Check$/);
  await ui.press(/Next saved word/);
  await act(async () => ui.client.setQueryData(["mobile-word-bank"], data => ({ ...data, savedWords: [fixture[1]] })));
  assert.match(ui.text(), /Saved word 1 \/ 1/);
  assert.doesNotMatch(ui.text(), /drill complete/);
  assert.deepEqual(ui.writes, []);
});

test("the course bank shares one scoped playback request, cancelling on word change, hide or route blur", async t => {
  const pending = [];
  const ui = await openBank(t, { track: "hsk-2", audio: signal =>
    new Promise(resolve => pending.push({ signal, resolve })) });
  await ui.press(/^0.8x$/);
  const hear = ui.button(/^Hear “已经”$/);
  await act(async () => { for (let i = 0; i < 16; i++) hear.onPress(); });
  assert.equal(pending.length, 1);
  assert.deepEqual(Object.fromEntries(new URLSearchParams(ui.requests.at(-1).split("?")[1])),
    { text: "已经", role: "female", track: "hsk-2", format: "url" });
  await ui.press(/^茶, reveal answer$/);
  assert.equal(pending[0].signal.aborted, true);
  await ui.press(/^Hear “茶”$/);
  await act(async () => pending[1].resolve({ url: "/tea.mp3" }));
  await act(async () => pending[0].resolve({ url: "/stale.mp3" }));
  assert.equal(ui.clips.length, 1);
  assert.equal(ui.clips[0].rate, 0.8);
  assert.match(ui.clips[0].source.uri, /tea.mp3/);
  assert.match(ui.text(), /Played 1 time/);
  await ui.press(/^Pause Audio$/);
  assert.ok(!ui.clips[0].playing);
  await ui.press(/^Hear “茶”$/);
  await act(async () => pending[2].resolve({ url: "/tea.mp3" }));
  assert.match(ui.text(), /Played 2 times/);
  await ui.press(/^Hide deck$/);
  assert.ok(!ui.clips[1].playing);
  await ui.press(/^Open deck$/);
  await ui.press(/^Type Pinyin drill$/);
  await ui.press(/^Hear pronunciation$/);
  await ui.blur();
  assert.equal(pending[3].signal.aborted, true);
  await act(async () => pending[3].resolve({ url: "/late.mp3" }));
  assert.equal(ui.clips.length, 2);
  assert.deepEqual(ui.writes, []);
});

test("only a confirmed removal updates both the course and native vocabulary cache", async t => {
  const ui = await openBank(t, { words: [fixture[0]] });
  const key = ["mobile-vocabulary", "track=hsk-1"];
  ui.client.setQueryData(key, { items: [], savedWords: fixture, previewMode: false });
  const remove = ui.button(/^Remove 已经 from word bank$/);
  await act(async () => { remove.onPress(); remove.onPress(); });
  assert.deepEqual(ui.writes, [{ type: "word", action: "remove", word: fixture[0] }]);
  assert.deepEqual(ui.client.getQueryData(key).savedWords, [fixture[1]]);
  assert.match(ui.text(), /0 saved words/);
  assert.match(ui.all("message")[0].message, /Save words/);
  const failed = await openBank(t, { synced: false });
  await failed.press(/^Remove 茶 from word bank$/);
  assert.match(failed.text(), /Couldn’t confirm the removal/);
  assert.ok(failed.button(/^茶, reveal answer$/));
});

test("no guest access, loading or unavailable data never masquerades as an empty collection", async t => {
  const guest = await openBank(t, { signedIn: false });
  assert.deepEqual(guest.requests, []);
  assert.ok(!guest.button(/View all saved words/));
  await guest.press(/Sign in to view your saved words/);
  assert.equal(guest.routes.at(-1).params.returnTo, "/vocabulary/word-bank");
  let resolve;
  let attempt = 0;
  const ui = await openBank(t, { readBank: () => ++attempt === 1 ? new Promise(done => { resolve = done; })
    : { savedWords: fixture, previewMode: false } });
  assert.ok(ui.all("view").some(v => v.accessibilityLabel === "Loading your saved words" && v.accessibilityState?.busy));
  await act(async () => resolve({ savedWords: fixture, previewMode: true }));
  assert.doesNotMatch(ui.text(), /0 saved words|已经/);
  await ui.press(/Couldn’t load your saved words/);
  assert.match(ui.text(), /2 saved words/);
});
