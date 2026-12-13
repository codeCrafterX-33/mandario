import assert from "node:assert/strict";
import { test } from "node:test";
import { act, isValidElement } from "react";
import { mandarinToneColors, splitPinyinTokens } from "../../lib/pinyin-typing.ts";
import { openLesson } from "./lesson-screen-host.mjs";

const text = node => Array.isArray(node) ? node.map(text).join("")
  : isValidElement(node) ? text(node.props.children) : String(node ?? "");
const reading = (ui, pinyin) => ui.all("text").find(v => text(v.children) === pinyin);

test("grammar examples use web syllable colors without changing the authored readings", async t => {
  const ui = await openLesson(t, "hsk-2", "01", "grammar");
  const examples = ui.lesson.grammar.flatMap(point => point.examples);
  assert.ok(examples.some(ex => ex.pinyin === "Nǐ nǚ’ér duō dà?"));
  assert.ok(examples.some(ex => ex.pinyin === "wǒ zhèng zài xiū xi ne 。"));
  for (const { pinyin } of examples) {
    const line = reading(ui, pinyin);
    assert.ok(line, pinyin);
    assert.ok(Array.isArray(line.children), "expected per-syllable tone spans in " + pinyin);
    assert.deepEqual(line.children.map(child => [text(child), child.props?.style?.color]),
      splitPinyinTokens(pinyin).map(token => [token.text, token.tone ? mandarinToneColors[token.tone] : undefined]));
  }
});

test("grammar readings follow text size and Pinyin without changing selected audio or stamps", async t => {
  const ui = await openLesson(t, "hsk-2", "01", "grammar");
  const pinyin = "wǒ měi tiān dōu shàng bān 。";
  const base = reading(ui, pinyin).style.fontSize;
  await ui.press(/^Extra large text size$/);
  assert.ok(reading(ui, pinyin).style.fontSize > base);
  await ui.press(/^Pinyin: On$/);
  for (const example of ui.lesson.grammar.flatMap(point => point.examples)) {
    assert.equal(reading(ui, example.pinyin), undefined);
    assert.ok(ui.text().includes(example.zh));
    assert.ok(ui.text().includes(example.en));
  }
  const example = /^Play example 你女儿多大？$/;
  await ui.press(example);
  assert.equal(ui.plays[0].text, "你女儿多大？");
  await act(async () => ui.plays[0].onFinished());
  await ui.press(/^Pinyin: Off$/);
  assert.ok(reading(ui, "Nǐ nǚ’ér duō dà?"));
  assert.ok(ui.button(example).accessibilityState.selected);
  await ui.press(/^Hear “你女儿多大？”$/);
  assert.deepEqual(ui.plays.map(clip => clip.text), ["你女儿多大？", "你女儿多大？"]);
  assert.deepEqual(ui.stampRequests, []);
});
