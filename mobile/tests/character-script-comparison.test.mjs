import { test } from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { screen } from "./study-screen-host.mjs";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";

const lab = async (t, id, broken = false) => {
  const entry = characterLabCatalogue.find(c => c.id === id);
  const urls = [];
  const ui = await screen(t, "learn/characters", async url => {
    if (url === "/api/mobile/characters") return { catalogue: [entry], levelOrder: {1:[id]} };
    if (url.startsWith("/api/learn/characters/progress?")) return { progress: {} };
    // Anything other than a read of a public guide, including progress writes, fails the test.
    assert.match(url, /^\/character-lab\/(strokes|traditional)\/[a-f0-9]+\.json$/);
    urls.push(url);
    if (broken && url.includes("/traditional/")) return { strokes: [], medians: [] };
    return JSON.parse(readFileSync(new URL("../../public" + url, import.meta.url), "utf8"));
  }, {
    "@react-native-async-storage/async-storage": { getAllKeys: async () => [] },
    "react-native": { useWindowDimensions: () => ({width:320,height:680,fontScale:1.6}) },
  });
  await ui.press(new RegExp("Practise " + id));
  return {...ui, urls};
};

test("the sheet shows the right strokes and exact Mandarin clip, and leaves tracing intact", async t => {
  const ui = await lab(t, "车");
  await ui.press(/^Trace$/);
  assert.equal(ui.urls.some(url => url.includes("traditional")), false);
  await ui.press(/Compare forms/);
  assert.match(ui.text(), /出租車/);
  assert.match(ui.text(), /chūzūchē/);
  assert.match(ui.text(), /7 strokes/);
  await ui.press(/Traditional/);
  assert.ok(ui.all("canvas").some(c => c.data.strokes.length === 7 && c.mode === "watch"));
  assert.ok(ui.all("canvas").some(c => c.data.strokes.length === 4 && c.mode === "trace"));
  await ui.press(/Hear 出租车/);
  assert.match(new URL(ui.plays[0].url, "https://mandario.test").searchParams.get("clip") ?? ui.plays[0].url, /hsk-1\/word-gemini-5d49f1d00b42189b3780debb\.mp3$/);
  assert.equal(ui.plays[0].text, "", "no fallback that could read a different sense");
  await ui.press(/Close comparison/);
  assert.equal(ui.all("canvas").length, 1);
  assert.equal(ui.all("canvas")[0].mode, "trace");
  assert.doesNotMatch(ui.text(), /出租車/);
  await ui.press(/^From memory$/);
  assert.equal(ui.button(/Compare/), undefined);
});

test("the readings of 大 are word-specific, not a pronunciation of the isolated character", async t => {
  const ui = await lab(t, "大");
  await ui.press(/Compare readings/);
  assert.match(ui.text(), /dàxué/);
  assert.match(ui.text(), /dàifu/);
  assert.equal(ui.button(/Hear 大学 in Mandarin/), undefined);
  await ui.press(/Hear 大夫/);
  assert.match(new URL(ui.plays[0].url, "https://mandario.test").searchParams.get("clip") ?? ui.plays[0].url, /hsk-4\/word-gemini-644071cb4e5228809b7cf7c0\.mp3$/);
  assert.equal(ui.all("canvas").length, 1);
});

test("a missing traditional guide leaves the comparison readable and retryable, never gradeable", async t => {
  const ui = await lab(t, "车", true);
  await ui.press(/Compare forms/);
  await ui.press(/Traditional/);
  assert.match(ui.text(), /出租車/);
  assert.ok(ui.button(/Retry/));
  assert.equal(ui.all("canvas").length, 1);
  await ui.press(/Simplified/);
  assert.equal(ui.all("canvas").length, 2);
  assert.equal(ui.button(/Retry/), undefined);
});
