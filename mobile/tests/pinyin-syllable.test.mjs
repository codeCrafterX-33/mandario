import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";
import { drillParams } from "../../lib/character-drill.ts";
import { screen } from "./study-screen-host.mjs";

const glyph = characterLabCatalogue.find(row => row.hanzi === "长");
const lesson = {slug:"the-great-wall", title:"The Great Wall", trackId:"elementary-1"};
const set = {activity:"great-wall-characters", prompts:[{id:"长", pinyin:"cháng / zhǎng", meaning:"long; to grow"}]};
const params = drillParams(lesson.slug, set);
async function open(t, pinyin) {
  return screen(t, "learn/characters", async url => {
    if (url === "/api/mobile/characters") return {catalogue: [glyph], levelOrder: {1:[glyph.id]}};
    if (url === "/api/mobile/courses/" + lesson.slug) return {lesson, characterDrills:{set, words:{}}};
    if (url.startsWith("/api/learn/characters/progress?")) return {progress:{}};
    if (url === glyph.strokeDataUrl) return JSON.parse(readFileSync(new URL("../../public" + url, import.meta.url), "utf8"));
    assert.fail("Unexpected request: " + url);
  }, {
    "@react-native-async-storage/async-storage": {
      getAllKeys: async () => [],
      getItem: async key => key === "mandario:lesson-reading:v1" ? JSON.stringify({pinyin}) : null,
    },
    "expo-router": {useLocalSearchParams: () => params},
    "react-native": {useWindowDimensions: () => ({width:320,height:680,fontScale:1.6})},
  });
}

test("the drill displays both authored readings but no breakdown during graded recall", async t => {
  const ui = await open(t, true);
  assert.match(ui.text(), /Syllable breakdown/);
  assert.match(ui.text(), /cháng Initial ch Final ang Tone 2nd/);
  assert.match(ui.text(), /zhǎng Initial zh Final ang Tone 3rd/);
  await ui.press(/^From memory$/);
  assert.doesNotMatch(ui.text(), /Syllable breakdown/);
  await ui.press(/^Watch$/);
  assert.match(ui.text(), /cháng Initial ch Final ang Tone 2nd/);
  assert.equal(ui.plays.length, 0, "passive breakdown never starts playback");
});

test("the existing Pinyin Off preference keeps the extra syllable aids hidden", async t => {
  const ui = await open(t, false);
  assert.match(ui.text(), /The Great Wall|CHARACTER 1/);
  assert.doesNotMatch(ui.text(), /Syllable breakdown/);
  await ui.press(/^Watch$/);
  assert.doesNotMatch(ui.text(), /Syllable breakdown/);
  assert.equal(ui.all("canvas")[0].mode, "watch");
});
