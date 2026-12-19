import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { characterLabCatalogue } from "../../lib/character-lab-corpus.ts";
import recordings from "../../lib/character-recordings.json" with { type: "json" };
import r2Recordings from "../../lib/r2-character-recordings.json" with { type: "json" };
import { screen } from "./study-screen-host.mjs";

async function open(t, hanzi, pinyin = true, sense = {}) {
  const glyph = { ...characterLabCatalogue.find(row => row.hanzi === hanzi), ...sense };
  const testUI = await screen(t, "learn/characters", async url => {
    if (url === "/api/mobile/characters") return {catalogue:[glyph],levelOrder:{1:[glyph.id]}};
    if (url.startsWith("/api/learn/characters/progress?")) return {progress:{}};
    if (url === glyph.strokeDataUrl) return JSON.parse(readFileSync(new URL("../../public"+url,import.meta.url),"utf8"));
    assert.fail("Unexpected request: "+url);
  },{
    "@react-native-async-storage/async-storage":{
      getAllKeys: async()=>[], getItem:async()=>JSON.stringify({pinyin}),
    },
    "react-native":{useWindowDimensions:()=>({width:320,height:680,fontScale:1.6})},
  });
  await testUI.press(new RegExp("Practise "+hanzi));
  return testUI;
}

test("the visible board gets exact Mandarin audio and its own radical; recall gets neither", async t => {
  const ui = await open(t,"爱");
  assert.match(ui.text(), /Radical 爪/);
  await ui.press(/Hear 爱 in Mandarin/);
  assert.equal(ui.plays.length,1);
  const media = new URL(ui.plays[0].url, "https://mandario.test");
  assert.equal(media.pathname, "/api/audio/vocabulary");
  assert.equal(media.searchParams.get("clip"), recordings["爱|ài"]);
  assert.equal(ui.plays[0].text,"","a broken exact recording cannot switch readings with speech");
  await ui.press(/^Trace$/);
  assert.ok(ui.button(/Hear 爱 in Mandarin/));
  await ui.press(/^From memory$/);
  assert.equal(ui.button(/Hear 爱 in Mandarin/),undefined);
  assert.doesNotMatch(ui.text(),/Radical 爪/);
});

test("the reading stays hidden when Pinyin is off, without removing verified audio", async t => {
  const ui = await open(t,"爱",false);
  assert.doesNotMatch(ui.text(),/\bài\b/);
  assert.ok(ui.button(/Hear 爱 in Mandarin/));
  assert.match(ui.text(),/Radical 爪/);
});

test("a published R2 recording still plays the exact reading", async t => {
  const ui = await open(t, "中");
  assert.match(ui.text(), /zhōng/);
  await ui.press(/Hear 中 in Mandarin/);
  assert.equal(ui.plays.length, 1);
  const media = new URL(ui.plays[0].url, "https://mandario.test");
  assert.equal(media.pathname, "/api/audio/vocabulary");
  assert.equal(media.searchParams.get("key"), r2Recordings["中|zhōng"]);
  assert.equal(ui.plays[0].text, "");
});

test("a missing alternate reading never borrows the other recording or device speech", async t => {
  const ui = await open(t, "中", true, { pinyin: "zhòng", meaning: "to hit the target" });
  assert.match(ui.text(), /zhòng/);
  assert.equal(Boolean(ui.button(/Hear 中 in Mandarin/)), false);
  assert.equal(ui.plays.length, 0);
});
