import assert from "node:assert/strict";
import { test } from "node:test";
import { isValidElement } from "react";
import { mandarinToneColors } from "../../lib/pinyin-typing.ts";
import { openLesson } from "./lesson-screen-host.mjs";

const contents = nodes => Array.isArray(nodes) ? nodes.map(contents).join("")
  : isValidElement(nodes) ? contents(nodes.props.children) : String(nodes ?? "");

test("HSK 2 Lesson 1 activity 8 reads the chosen sentence, not the future answer, and follows the controls", async t => {
  const ui = await openLesson(t, "hsk-2", "01", "exercises");
  assert.match(ui.text(), /我每天___上班。/);
  assert.match(ui.text(), /wǒ měi tiān\s*___\s*shàng bān/);
  assert.doesNotMatch(ui.text(), /tiān dōu shàng/);
  assert.match(ui.text(), /zhèng zài/);
  assert.ok(ui.button(/^都$/));
  await ui.press(/^才$/);
  assert.match(ui.text(), /wǒ měi tiān cái shàng bān/);
  assert.doesNotMatch(ui.text(), /tiān dōu shàng/);
  assert.ok(!ui.button(/^Hear complete sentence$/));
  await ui.press(/^都$/);
  const sentence = () => ui.all("text").find(v => contents(v.children).includes("wǒ měi tiān dōu shàng bān"));
  const base = sentence();
  assert.ok(base);
  const colors = base.children.filter(isValidElement).map(child => child.props.style.color);
  assert.deepEqual(colors, [3, 3, 1, 1, 4, 1].map(n => mandarinToneColors[n]));
  assert.match(ui.text(), /都 makes the daily pattern explicit\./);
  await ui.press(/^Extra large text size$/);
  assert.ok(sentence().style.fontSize > base.style.fontSize);
  await ui.press(/^Pinyin: On$/);
  assert.doesNotMatch(ui.text(), /tiān dōu|cái|zhèng|dōu/);
  assert.match(ui.text(), /我每天都上班。/);
  await ui.press(/^Hear complete sentence$/);
  assert.equal(ui.plays.at(-1).text, "我每天都上班。");
  await ui.press(/^Pinyin: Off$/);
  assert.ok(sentence());
  assert.deepEqual(ui.stampRequests, []);
});

test("Speaker A and dialogue choices follow Pinyin without changing the audio", async t => {
  const ui = await openLesson(t, "hsk-2", "01", "exercises");
  for (const answer of [/^都$/, /^正在$/, /^As early as six$/, /^Resting$/]) {
    await ui.press(answer);
    await ui.press(/^Next exercise/);
  }
  assert.match(ui.text(), /nǐ yǐ jīng qǐ chuáng le ma/);
  assert.match(ui.text(), /wǒ xiǎng hē chá/);
  await ui.press(/^Pinyin: On$/);
  assert.doesNotMatch(ui.text(), /qǐ chuáng|xiǎng hē/);
  assert.match(ui.text(), /你已经起床了吗？/);
  await ui.press(/^Hear Speaker A$/);
  assert.equal(ui.plays.at(-1).text, "你已经起床了吗？");
  await ui.press(/^起床了。$/);
  assert.ok(ui.button(/^Next exercise/));
});

test("Pinyin works on checkpoint questions, choices and feedback, including standalone audio", async t => {
  const ui = await openLesson(t, "elementary-1", "08", "challenge");
  assert.match(ui.text(), /wǔ yuè bā hào/);
  for (const answer of [/^五月八号$/, /^今天几号？$/]) {
    await ui.press(answer);
    await ui.press(/^Next situation/);
  }
  assert.match(ui.text(), /míng tiān jiàn/);
  await ui.press(/^Play 明天见！$/);
  assert.equal(ui.plays.at(-1).text, "明天见！");
  await ui.press(/^Tomorrow$/);
  assert.ok(ui.text().match(/míng tiān jiàn/g).length >= 3);
  await ui.press(/^Pinyin: On$/);
  assert.doesNotMatch(ui.text(), /míng tiān/);
  assert.match(ui.text(), /Exactly. 明天见/);
  assert.deepEqual(ui.stampRequests, []);
});

test("A Pinyin-only listening hint never falls back to unmapped Hanzi or a legacy transcript", async t => {
  const audioText = "你好𠮷。";
  const ui = await openLesson(t, "hsk-2", "01", "exercises", { lesson: { exercises: [{
    id: "test-listening", kind: "listening", badge: "Listen", prompt: "Which greeting?",
    audioText, chinese: audioText, answer: 0, options: [{ text: "Hello", explanation: "Correct." }],
  }] } });
  assert.ok(!ui.button(/Play 你好/));
  await ui.press(/^Peek Pinyin hint$/);
  assert.match(ui.text(), /nǐ hǎo/);
  assert.doesNotMatch(ui.text(), /你|好|𠮷/);
  await ui.press(/^Hello$/);
  assert.ok(ui.text().includes(audioText));
});
