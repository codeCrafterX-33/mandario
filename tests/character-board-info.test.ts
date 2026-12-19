import assert from "node:assert/strict";
import {test} from "node:test";
import {characterRecording} from "../lib/character-audio";
import {practiceRecording, verifiedRadical} from "../lib/character-board-info";

test("the practice speaker chooses the exact written reading", () => {
  assert.deepEqual(practiceRecording({hanzi:"爱",pinyin:"ài"}), {
    url: characterRecording("爱","ài"), text:"爱", pinyin:"ài", word:false,
  });
  assert.equal(practiceRecording({hanzi:"行",pinyin:"háng"}), undefined);
  assert.equal(practiceRecording({hanzi:"长",pinyin:"cháng / zhǎng"}), undefined);
});

test("the isolated reading takes priority over contextual audio", () => {
  const drill = {word:"中国",prompts:[{id:"中",pinyin:"zhōng"},{id:"国",pinyin:"guó"}]};
  assert.deepEqual(practiceRecording({hanzi:"中",pinyin:"zhōng"},drill), {
    url:characterRecording("中","zhōng"), text:"中", pinyin:"zhōng", word:false,
  });
  assert.equal(practiceRecording({hanzi:"中",pinyin:"zhòng"},drill),undefined);
  assert.deepEqual(practiceRecording({hanzi:"中",pinyin:"zhōng"},{...drill,prompts:drill.prompts.slice(0,1)}),practiceRecording({hanzi:"中",pinyin:"zhōng"}));
  assert.deepEqual(practiceRecording({hanzi:"中",pinyin:"zhōng"},{...drill,prompts:[...drill.prompts].reverse()}),practiceRecording({hanzi:"中",pinyin:"zhōng"}));
});

test("display only a real catalogue radical, never a stroke or component guessed from the glyph", () => {
  assert.equal(verifiedRadical("爪"),"爪");
  assert.equal(verifiedRadical("𠂉"),"𠂉");
  assert.equal(verifiedRadical(undefined),undefined);
  assert.equal(verifiedRadical("氵言"),undefined);
  assert.equal(verifiedRadical("?"),undefined);
});
