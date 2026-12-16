import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { act } from "react";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";
import { screen } from "./study-screen-host.mjs";

const writingStorage = {
  getAllKeys: async () => [], setItem: async () => {}, removeItem: async () => {},
};
const read = path => readFileSync(new URL(path, import.meta.url), "utf8");

test("Character Lab loads published strokes and retries the same operation until receipted", async t => {
  const requests = [];
  const glyph = characterLabCatalogue.find(c => c.hanzi === "人");
  const ui = await screen(t, "learn/characters", async (url, options) => {
    if (url === "/api/mobile/characters") return { catalogue: [glyph], levelOrder: { 1: [glyph.id] } };
    if (url.startsWith("/api/learn/characters/progress?")) return { progress: {} };
    if (url === glyph.strokeDataUrl) return JSON.parse(read("../../public" + url));
    assert.equal(url, "/api/learn/characters/progress");
    requests.push(options.body);
    return { acceptedOperationIds: requests.length === 1 ? [] : [options.body.attempts[0].operationId] };
  }, {
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({}) },
    "@react-native-async-storage/async-storage": writingStorage,
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
  });
  assert.ok(ui.button(/^← Home$/).style.minHeight >= 48);
  assert.equal(ui.all("menu").length, 1);
  assert.equal(ui.all("canvas").length, 0);
  await ui.press(/Practise 人/);
  assert.ok(ui.button(/^← Character Lab$/));
  assert.ok(!ui.button(/^← Home$/));
  assert.equal(ui.all("canvas")[0].mode, "watch");
  await ui.press(/Continue to tracing/);
  await act(async () => ui.all("canvas")[0].onComplete(true));
  assert.equal(requests.length, 0);
  await ui.press(/Try from memory/);
  const [canvas] = ui.all("canvas");
  assert.equal(canvas?.data.strokes.length, 2);
  await act(async () => canvas.onComplete(true));
  const attempt = requests[0].attempts[0];
  assert.equal(requests[0].accountId, "learner");
  assert.equal(attempt.outcome, "assisted");
  assert.equal(attempt.characterId, glyph.id);
  assert.match(attempt.operationId, /^[a-zA-Z0-9_-]{1,128}$/);
  assert.ok(Number.isSafeInteger(attempt.practisedAt));
  assert.doesNotMatch(ui.text(), /progress saved/i);
  await ui.press(/retry|try again/i);
  assert.deepEqual(requests[1], requests[0]);
  assert.match(ui.text(), /progress saved/i);
  await ui.press(/See session results/);
  await ui.press(/Retry missed/);
  await ui.press(/^From memory$/);
  await act(async () => ui.all("canvas")[0].onComplete());
  assert.equal(requests[2].attempts[0].outcome, "unaided");
  assert.notEqual(requests[2].attempts[0].operationId, attempt.operationId);
});

test("Quick Review distinguishes a load failure from an empty queue", async t => {
  let failed = false;
  const ui = await screen(t, "learn/quick-review", async () => {
    if (!failed) { failed = true; throw new Error("offline"); }
    return { items: [] };
  }, { "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({ replace() {} }) } });
  assert.doesNotMatch(ui.text(), /caught up|completed/i);
  await ui.press(/retry|try again/i);
  assert.match(ui.text(), /caught up|nothing to review|no .*due/i);
});

for (const result of [{ saved: true, correct: true }, { saved: false, reason: "stale" }]) {
  test(`Quick Review keeps the selected due answer through failure and handles ${result.saved ? "saved" : "stale"}`, async t => {
    const requests = [];
    const item = { id: "hello", dueAt: "2025-01-01T00:00:00.000Z", choices: ["Hello", "Goodbye"], answer: 0, explanation: "你好" };
    const ui = await screen(t, "learn/quick-review", async (_, options) => {
      if (!options?.body) return { items: [item] };
      requests.push(options.body);
      if (requests.length === 1) throw new Error("offline");
      return result;
    }, { "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({ replace() {} }) } });
    await ui.press(/^Hello$/);
    await ui.press(/^Check answer$/);
    assert.ok(!ui.button(/next|finish/i));
    await ui.press(/retry|try again/i);
    assert.deepEqual(requests, Array(2).fill({ id: item.id, dueAt: item.dueAt, selected: "Hello" }));
    assert.match(ui.text(), result.saved ? /answer saved/i : /already|rescheduled|changed/i);
    await ui.press(/next|finish/i);
    assert.match(ui.text(), /round complete|review complete/i);
  });
}

test("Retry plays the paper track and displays the protected picture for H21004 Q1", async t => {
  const { questions, paperConfig } = JSON.parse(read("../../content/exams/h21004/paper.json"));
  const q = questions[0];
  const ui = await screen(t, "profile/review/retry", async () => ({ questions: [{
    ...q, databaseId: q.id, id: 1, question: q.questionText, paperAudio: paperConfig.audioUrl, audioUrl: null,
  }] }));
  const headers = { Authorization: "Bearer session-test" };
  assert.deepEqual(ui.all("image")[0]?.source, { uri: "https://example.test" + q.presentation.imageUrl, headers });
  await ui.press(/play/i);
  assert.equal(ui.plays[0]?.url, paperConfig.audioUrl);
  assert.deepEqual(ui.plays[0]?.headers, headers);
});

test("Retry shows option images without playing the paper recording for reading questions", async t => {
  const ui = await screen(t, "profile/review/retry", async () => ({ questions: [{
    databaseId: "reading", id: 1, section: "READING", paperAudio: "/api/exam-media/paper/listening.mp3",
    presentation: { optionImages: ["/api/exam-media/paper/q1.webp", "https://example.org/word.webp"] },
    options: ["A", "B"],
  }] }));
  assert.ok(!ui.button(/play/i));
  assert.equal(ui.all("image").length, 2);
  assert.equal(ui.all("image").find(i => i.source.uri.includes("example.org")).source.headers, undefined);
});

test("Character Lab keeps lesson and search filters, opens a single card, and prioritises due practice", async t => {
  const entries = characterLabCatalogue.filter(c => c.level === 1).slice(0,6);
  const glyph = entries[5];
  const ui = await screen(t,"learn/characters",async (url) => {
    if (url === "/api/mobile/characters") return {catalogue:entries,levelOrder:{1:entries.map(c=>c.id),2:[]}};
    if (url.startsWith("/api/learn/characters/progress?")) return {progress:{[glyph.id]:{nextReviewAt:1}}};
    return JSON.parse(read("../../public"+url));
  }, {
    "expo-router": {useLocalSearchParams:()=>({}),useRouter:()=>({})},
    "@react-native-async-storage/async-storage": writingStorage,
    "react-native-safe-area-context":{useSafeAreaInsets:()=>({top:0,bottom:0})},
  });
  await ui.press(/Start a 5-character session/);
  assert.ok(ui.text().includes(glyph.meaning));
  assert.match(ui.text(),/1 of 5/);
  await ui.press(/← Character Lab/);
  await ui.press(/All HSK 1 characters/);
  await ui.press(/1\. First connections/);
  await act(async()=>ui.all("input")[0].onChangeText("ren"));
  assert.ok(ui.button(/Practise 人/));
  assert.ok(!ui.button(/Practise 你/));
  await ui.press(/Hear 人 in Mandarin/);
  assert.equal(ui.plays.at(-1)?.text, "人");
  assert.match(new URL(ui.plays.at(-1)?.url, "https://mandario.test").searchParams.get("clip") ?? ui.plays.at(-1)?.url, /\/word-gemini-[a-f0-9]{24}\.mp3$/);
  await ui.press(/Practise 人/);
  assert.match(ui.text(),/1 of 1/);
  await ui.press(/← Character Lab/);
  assert.equal(ui.all("input")[0].value,"ren");
  assert.ok(ui.button(/1\. First connections/));
});

test("Character Lab opens an HSK 6 glyph from the syllabus and filters by strokes", async t => {
  const glyph = characterLabCatalogue.find(c => c.hanzi === "逼");
  const ui = await screen(t, "learn/characters", async url => {
    if (url === "/api/mobile/characters") return {
      catalogue: [glyph],
      levelOrder: { 1: [], 2: [] },
      syllabusOrder: { 1: [], 2: [], 3: [], 4: [], 5: [], 6: [glyph.id] },
    };
    if (url.startsWith("/api/learn/characters/progress?")) return { progress: {} };
    assert.equal(url, glyph.strokeDataUrl);
    return JSON.parse(read("../../public" + url));
  }, {
    "expo-router": { useLocalSearchParams: () => ({ level: "6" }), useRouter: () => ({}) },
    "@react-native-async-storage/async-storage": writingStorage,
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
  });

  assert.ok(ui.button(/HSK level, HSK 6/));
  await ui.press(/Any stroke count/);
  assert.ok(ui.button(/^12 strokes$/), ui.text());
  await ui.press(/^12 strokes$/);
  await ui.press(/Practise 逼/);
  assert.match(ui.text(), /CHARACTER 1 · 12 STROKES/);
  assert.equal(ui.all("canvas")[0].mode, "watch");
  await ui.press(/^Trace$/);
  assert.equal(ui.all("canvas")[0].mode, "trace");
  await ui.press(/^From memory$/);
  assert.equal(ui.all("canvas")[0].mode, "write");
});

test("Quick Review uses the selected course and only commits the final choice after Check answer", async t => {
  const requests = [];
  const ui = await screen(t, "learn/quick-review", async (path, options) => {
    requests.push({ path, body: options.body });
    if (!options.body) return { lessonTitle: "At a table", items: [{ id: "hello", dueAt: "2025-01-01T00:00:00.000Z", choices: ["Hello", "Goodbye"], answer: 0, explanation: "你好" }] };
    return { saved: true, correct: true };
  }, { "expo-router": { useLocalSearchParams: () => ({ track: "hsk-2" }), useRouter: () => ({ push() {} }) } });
  assert.equal(requests[0].path, "/api/mobile/quick-review?track=hsk-2");
  await ui.press(/^Goodbye$/);
  await ui.press(/^Hello$/);
  assert.equal(requests.filter(r => r.body).length, 0);
  await ui.press(/^Check answer$/);
  assert.equal(requests.find(r => r.body).body.selected, "Hello");
  await ui.press(/^Finish review$/);
  assert.match(ui.text(), /1 of 1 correct/);
});

test("signed-out Quick Review links to sign-in and keeps the course on return", async t => {
  const destinations = [];
  const ui = await screen(t, "learn/quick-review", async () => {
    assert.fail("Guest Quick Review should not request a private queue");
  }, {
    "expo-router": {
      useLocalSearchParams: () => ({ track: "hsk-2" }),
      useRouter: () => ({ push: target => destinations.push(target) }),
    },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ isConfigured: true, getToken: async () => null, userId: null, isSignedIn: false }) },
  });
  await ui.press(/^Sign in$/i);
  assert.deepEqual(destinations, [{ pathname: "/(auth)/sign-in", params: { returnTo: "/learn/quick-review?track=hsk-2" } }]);
});

test("offline Quick Review does not offer a sign-in action that cannot open", async t => {
  const ui = await screen(t, "learn/quick-review", async () => { assert.fail("offline"); }, {
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({}) },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ isConfigured: false, getToken: async () => null, userId: null, isSignedIn: false }) },
  });
  assert.match(ui.text(), /account.*unavailable/i);
  assert.ok(!ui.button(/^Sign in$/i));
});
