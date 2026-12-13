import assert from "node:assert/strict";
import { test } from "node:test";
import { openLesson } from "./lesson-screen-host.mjs";

async function openListening(t, track) {
  const ui = await openLesson(t, track, "01", "exercises");
  // Reach the first listening exercise through the same workbook as the learner.
  for (const item of ui.lesson.exercises) {
    if (item.kind === "listening") break;
    assert.equal(ui.button(/^Peek Pinyin hint$/), undefined);
    await ui.press(new RegExp("^" + item.options[item.answer].text + "$"));
    await ui.press(/^Next exercise/);
  }
  assert.ok(ui.button(/^Play listening prompt$/));
  return ui;
}

test("HSK 2 workbook: listening hints are opt-in, audio stays playable and no transcript leaks before success", async t => {
  const ui = await openListening(t, "hsk-2");
  const visible = () => [ui.text(), ...["text", "view", "button"].flatMap(kind =>
    ui.all(kind).flatMap(v => [v.accessibilityLabel, v.accessibilityValue?.text]))].join(" ");
  const phonetics = /wǒ\s*liù\s*diǎn\s*jiù\s*qǐ\s*chuáng/i;
  const peek = /^Peek Pinyin hint$/;
  const hide = /^Hide Pinyin hint$/;
  assert.equal(ui.button(peek).accessibilityState.expanded, false);
  assert.doesNotMatch(visible(), /Transcript:|起|床|chuáng/);
  await ui.press(peek);
  assert.equal(ui.button(hide).accessibilityState.expanded, true);
  assert.match(ui.text(), phonetics);
  assert.doesNotMatch(visible(), /Transcript:|起|床/);
  await ui.press(/^Play listening prompt$/);
  assert.equal(ui.plays.at(-1).text, "我六点就起床。");
  await ui.press(hide);
  assert.doesNotMatch(visible(), /chuáng/);
  await ui.press(/^At noon$/);
  assert.equal(ui.button(/^Next exercise/), undefined);
  await ui.press(peek);
  assert.match(ui.text(), phonetics);
  assert.doesNotMatch(visible(), /Transcript:|起|床/);

  await ui.press(/^Pinyin: On$/);
  assert.equal(ui.button(/Pinyin hint$/), undefined);
  assert.doesNotMatch(visible(), /Transcript:|起|床|chuáng/);
  await ui.press(/^Pinyin: Off$/);
  assert.equal(ui.button(peek).accessibilityState.expanded, false);
  assert.doesNotMatch(visible(), /chuáng/);
  await ui.press(peek);
  await ui.press(/^As early as six$/);
  assert.equal(ui.button(/Pinyin hint$/), undefined);
  assert.match(ui.text(), /Transcript:/);
  assert.match(ui.text(), phonetics);
  assert.match(visible(), /起/);
  await ui.press(/^Next exercise/);
  assert.equal(ui.button(peek).accessibilityState.expanded, false);
  assert.doesNotMatch(visible(), /Transcript:|chuáng|xiū|息/);
  await ui.press(peek);
  assert.match(ui.text(), /wǒ\s*zhèng\s*zài\s*xiū/i);
  assert.doesNotMatch(visible(), /Transcript:|息/);
  await ui.press(/^Play listening prompt$/);
  assert.equal(ui.plays.at(-1).text, "我正在休息呢。");
  assert.deepEqual(ui.stampRequests, []);
});

test("HSK 1 workbook: Pinyin off still permits listening and a correct answer reveals the transcript and translation", async t => {
  const ui = await openListening(t, "hsk-1");
  const greeting = ui.lesson.exercises.find(item => item.kind === "listening");
  await ui.press(/^Pinyin: On$/);
  assert.equal(ui.button(/Pinyin hint$/), undefined);
  await ui.press(/^Play listening prompt$/);
  assert.equal(ui.plays.at(-1).text, greeting.audioText);
  await ui.press(/^Someone they are apologizing to$/);
  assert.ok(!ui.text().includes(greeting.englishHint));
  assert.doesNotMatch(ui.text(), /Transcript:|您好|xiè/);
  await ui.press(/^An elder, teacher, or host$/);
  assert.ok(ui.text().includes(greeting.audioText));
  assert.ok(ui.text().includes(greeting.englishHint));
  assert.doesNotMatch(ui.text(), /xiè/);
  await ui.press(/^Pinyin: Off$/);
  assert.match(ui.text(), /xiè/);
  assert.equal(ui.button(/Pinyin hint$/), undefined);
  assert.deepEqual(ui.stampRequests, []);
});
