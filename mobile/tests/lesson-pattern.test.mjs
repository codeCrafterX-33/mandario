import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import { openLesson } from "./lesson-screen-host.mjs";

async function chooseActivity(ui, title) {
  await ui.press(/^Activity \d+ of \d+/);
  await ui.press(title);
}

test("HSK 2 Lesson 1: jumps and Previous save the selected activity; only practising earns a stamp", async t => {
  const routes = [];
  const ui = await openLesson(t, "hsk-2", "01", "phonetics", { navigate: route => routes.push(route) });
  const { steps, slug } = ui.lesson;
  const saved = () => JSON.parse(ui.storage.get("mandario:activity:learner:" + slug));
  assert.ok(ui.button(/^Activity 1 of 9 · Hear the timing$/));
  assert.equal(ui.button(/^← Previous$/), undefined);
  await ui.press(/^Activity 1 of 9/);
  const rows = ui.all("button").filter(b => steps.some(s => s.title === b.accessibilityLabel));
  assert.deepEqual(rows.map(b => b.accessibilityLabel), steps.map(s => s.title));
  await ui.press(/^每…都… · 正在…呢$/);
  assert.equal(ui.button(/^Activity 3 of 9/).accessibilityState.expanded, false);
  assert.equal(ui.button(/^Close activities$/), undefined);
  assert.ok(ui.text().includes(steps[2].intro));
  assert.deepEqual(saved(), { activity: steps[2].id, stamps: [] });
  await ui.press(/^← Previous$/);
  assert.ok(ui.button(/^Activity 2 of 9 · Routines & breathing room$/));
  assert.deepEqual(saved(), { activity: steps[1].id, stamps: [] });
  assert.deepEqual(ui.stampRequests, []);
  await ui.press(/^I practised this/);
  assert.deepEqual(saved(), { activity: steps[2].id, stamps: [steps[1].id] });
  await ui.press(/^Activity 3 of 9/);
  const earned = ui.button(/^Routines & breathing room$/);
  assert.match(earned.accessibilityValue.text, /stamp collected/i);
  assert.equal(earned.accessibilityState.selected, false);
  assert.ok(ui.button(/^每…都… · 正在…呢$/).accessibilityState.selected);
  await ui.press(/^Routines & breathing room$/);
  await ui.press(/^Activity 2 of 9/);
  const revisited = ui.button(/^Routines & breathing room$/);
  assert.ok(revisited.accessibilityState.selected);
  assert.match(revisited.accessibilityValue.text, /stamp collected/i);
  await ui.press(/^Close activities$/);
  await ui.press(/^Lesson revision/);
  assert.deepEqual(routes, [{ pathname: "/learn/revision/[slug]", params: { slug, fromLesson: "1", returnActivity: steps[1].id } }]);
  assert.deepEqual(ui.stampRequests, [steps[1].id]);
});

test("Pattern Playground keeps the web labels, changing sentence, and tone note", async t => {
  const ui = await openLesson(t, "hsk-1", "02");
  assert.match(ui.text(), /Pattern formula/i);
  assert.ok(ui.text().includes(ui.pattern.formula));
  const selectors = () => ui.all("button").filter(b => b.accessibilityRole === "combobox");
  assert.deepEqual(selectors().map(b => b.accessibilityLabel), ["Subject", "是 / 不是", "Role"]);
  assert.deepEqual(selectors().map(b => b.accessibilityValue.text), ["他 (Tā)", "是 (shì)", "学生 (xuésheng)"]);
  assert.ok(ui.text().includes(ui.pattern.noteTitle));
  assert.ok(ui.text().includes(ui.pattern.noteBody));
  await ui.press(/^Subject$/);
  assert.equal(ui.button(/^Subject$/).accessibilityState.expanded, true);
  await ui.press(/^我 \(Wǒ\)$/);
  assert.equal(ui.button(/^Subject$/).accessibilityState.expanded, false);
  await ui.press(/^是 \/ 不是$/);
  await ui.press(/^不是 \(bú shì\)$/);
  await ui.press(/^Role$/);
  await ui.press(/^老师 \(lǎoshī\)$/);
  assert.ok(ui.text().includes("Wǒ bú shì lǎoshī."));
  assert.ok(ui.text().includes("I is not / am not a teacher."));
  await ui.press(/^Hear it in Chinese$/);
  assert.equal(ui.plays.at(-1).text, "我不是老师。");
  await ui.press(/^Hear 我不是老师。$/);
  assert.equal(ui.plays.at(-1).text, "我不是老师。");
  await ui.press(/^Pinyin: On$/);
  assert.ok(!ui.text().includes("Wǒ bú shì lǎoshī."));
  assert.ok(ui.button(/^Hear 我不是老师。$/));
});

test("Pattern slot suffixes appear by the controls, never duplicated in the recording", async t => {
  const ui = await openLesson(t, "elementary-1", "08");
  assert.ok(ui.text().includes("月 →"));
  await ui.press(/^Month$/);
  await ui.press(/^十二 \(shí èr\)$/);
  await ui.press(/^Hear 今天十二月三号。$/);
  assert.equal(ui.plays.at(-1).text, "今天十二月三号。");
  assert.ok(ui.text().includes("Today is December 3."));
});

test("The pinned audio follows selected examples and never replays a stale activity", async t => {
  const ui = await openLesson(t, "hsk-1", "02", "words");
  await ui.press(/^Hear it in Chinese$/);
  assert.equal(ui.plays.at(-1).text, "他");
  await ui.press(/^Play example 他是我的朋友。$/);
  assert.equal(ui.plays.at(-1).text, "他是我的朋友。");
  await ui.press(/^Hear it in Chinese$/);
  assert.equal(ui.plays.at(-1).text, "他是我的朋友。");
  await chooseActivity(ui, /^是, 吗 vs. 呢 & 的$/);
  await ui.press(/^Play example 他不是老师。$/);
  await ui.press(/^Hear “他不是老师。”$/);
  assert.equal(ui.plays.at(-1).text, "他不是老师。");
  await chooseActivity(ui, /^Enclosures & radicals$/);
  await ui.press(/^Play 口$/);
  await ui.press(/^Hear 口$/);
  assert.equal(ui.plays.at(-1).text, "口");
  await chooseActivity(ui, /^Lesson 2 checkpoint$/);
  assert.equal(ui.button(/^Minimize audio player$/), undefined);
});

test("The dock follows sound lab and conversation without exposing a masked line", async t => {
  const ui = await openLesson(t, "hsk-1", "02", "phonetics");
  await ui.press(/^d vs. t$/);
  await ui.press(/^Hear it in Chinese$/);
  assert.equal(ui.plays.at(-1).text, "大 / 他");
  await chooseActivity(ui, /^At the study table$/);
  await ui.press(/^Hear selected line$/);
  assert.equal(ui.plays.at(-1).text, "林安，你是中国人吗？");
  await ui.press(/^Role-play mode$/);
  assert.ok(!ui.button(/^Hear selected line$/));
  await ui.press(/say this line aloud/i);
  await ui.press(/^Hear selected line$/);
  assert.equal(ui.plays.at(-1).text, "林安，你是中国人吗？");
});


for (const label of [/^Hear it in Chinese$/, /^Hear 他是学生。$/]) {
  test(`Switching activities cancels a pending clip from ${label.source}`, async t => {
    let finish;
    const ui = await openLesson(t, "hsk-1", "02", "pattern", {
      fetchAudio: () => new Promise(resolve => { finish = resolve; }),
    });
    await act(async () => { void ui.button(label).onPress(); });
    assert.ok(finish);
    await chooseActivity(ui, /^Lesson 2 checkpoint$/);
    assert.ok(ui.button(/^Activity 9 of 9/));
    await act(async () => finish({ url: "https://example.test/audio.mp3" }));
    assert.equal(ui.plays.length, 0);
    assert.equal(ui.button(/^I practised this/), undefined, "checkpoint still requires a passing result");
    assert.deepEqual(ui.stampRequests, []);
  });

  test(`Leaving for Lesson Revision cancels a pending clip from ${label.source}`, async t => {
    const focusCallbacks = new Set();
    const cancellations = new Set();
    let pending;
    let destination;
    const clips = [];
    let active = null;
    const enter = callback => { const cleanup = callback(); if (cleanup) cancellations.add(cleanup); return cleanup; };
    const leave = () => { for (const cleanup of cancellations) cleanup(); cancellations.clear(); };
    const ui = await openLesson(t, "hsk-1", "02", "pattern", {
      fetchAudio: () => new Promise(resolve => { pending = resolve; }),
      navigate: route => { destination = route; leave(); },
      overrides: {
        "@react-navigation/native": {
          useFocusEffect(callback) {
            React.useEffect(() => {
              focusCallbacks.add(callback);
              const cleanup = enter(callback);
              return () => {
                focusCallbacks.delete(callback);
                if (cancellations.delete(cleanup)) cleanup();
              };
            }, [callback]);
          },
        },
        "@/audio/useMandarioAudio": {
          useMandarioAudio() {
            const owner = React.useRef({});
            return React.useMemo(() => ({
              play(clip) { active = owner.current; clips.push(clip); },
              stop() { if (active === owner.current) active = null; },
              isPlaying: false,
            }), []);
          },
        },
      },
    });
    await act(async () => { void ui.button(label).onPress(); });
    assert.ok(pending, "tap requested the selected recording");
    await ui.press(/^Lesson revision/);
    assert.equal(destination.pathname, "/learn/revision/[slug]");
    await act(async () => pending({ url: "https://example.test/audio.mp3" }));
    assert.equal(clips.length, 0, "a late response must not play behind Revision");
    await act(async () => { for (const callback of focusCallbacks) enter(callback); });
    assert.ok(ui.button(/^Activity 4 of 9 · Describe who people are$/));
    await act(async () => { void ui.button(label).onPress(); });
    await act(async () => pending({ url: "https://example.test/audio.mp3" }));
    assert.equal(clips.length, 1);
    assert.ok(active);
    await act(async () => leave());
    assert.equal(active, null, "leaving must also stop a clip already playing");
  });
}
