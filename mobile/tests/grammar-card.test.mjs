import assert from "node:assert/strict";
import { test } from "node:test";
import { mandarinToneColors } from "../../lib/pinyin-typing.ts";
import { openLesson } from "./lesson-screen-host.mjs";

test("HSK 2 Lesson 1: all six grammar cards label points, formulas and cautions without losing mixed-language text", async t => {
  const ui = await openLesson(t, "hsk-2", "01", "grammar");
  const views = ui.all("view");
  const line = label => views.find(v => v.accessibilityLabel === label);
  assert.equal(line("每…都… · 正在…呢").accessibilityRole, "header");
  assert.equal(ui.lesson.grammar.length, 6);
  for (const [index, point] of ui.lesson.grammar.entries()) {
    assert.ok(ui.text().includes("Point " + (index + 1)));
    assert.equal(line(point.title).accessibilityRole, "header");
    assert.ok(line("Formula: " + point.formula));
    assert.ok(line(point.summary));
    if (point.watchOut) assert.ok(line("Watch out: " + point.watchOut));
  }
  assert.equal((ui.text().match(/Watch out:/g) ?? []).length, 4);
  assert.match(ui.text(), /Formula: měi 每 \+ time \/ measure phrase \+ dōu 都 \+ verb/);
  assert.match(ui.text(), /Watch out: Do not add ma 吗 to an shì 是 bu 不 shì 是 question\./);
  const first = ui.button(/^Play example 我每天都上班。$/);
  assert.ok(first.accessibilityState.selected);
  assert.equal(first.style.at(-1).backgroundColor, "#f6dfac");
  assert.ok(ui.button(/^Activity 3 of 9/));
  assert.deepEqual(ui.stampRequests, []);
});

test("grammar annotations use lesson tones, scale with A++, and disappear when Pinyin is off", async t => {
  const ui = await openLesson(t, "hsk-2", "01", "grammar");
  const reading = syllable => ui.all("text").find(v => v.children === syllable && v.style?.fontWeight);
  for (const [syllable, tone] of [["dōu", 1], ["cái", 2], ["měi", 3], ["zhèng", 4], ["ne", 5]]) {
    assert.equal(reading(syllable).style.color, mandarinToneColors[tone]);
  }
  const base = reading("zhèng").style.fontSize;
  await ui.press(/^Extra large text size$/);
  assert.ok(reading("zhèng").style.fontSize > base);
  await ui.press(/^Pinyin: On$/);
  assert.doesNotMatch(ui.text(), /zhèng|cái|dōu|měi/);
  assert.ok(ui.text().includes("Formula: 每 + time / measure phrase + 都 + verb"));
  assert.ok(ui.text().includes("Watch out: Do not add 吗 to an 是不是 question."));
  assert.ok(ui.text().includes(ui.lesson.grammar[0].summary));
  await ui.press(/^Pinyin: Off$/);
  assert.equal(reading("zhèng").style.color, mandarinToneColors[4]);
  assert.deepEqual(ui.stampRequests, []);
});
