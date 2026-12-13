import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import { openLesson } from "./lesson-screen-host.mjs";

// Exercise the route and both controls together. Simulate native start/stop
// separately from finishing so a tap during playback isn't a normal replay.
function player() {
  const clips = [];
  let playing;
  return {
    clips,
    get active() { return playing; },
    useMandarioAudio() {
      const [isPlaying, setPlaying] = React.useState(false);
      const stop = React.useCallback(() => { playing = null; setPlaying(false); }, []);
      return {
        isPlaying, stop,
        play(input) {
          assert.ok(!playing, "the previous clip must stop before its replacement starts");
          const clip = {
            ...input,
            finish() {
              if (playing === clip) stop();
              input.onFinished();
            },
            fail() {
              if (playing === clip) stop();
              input.onError();
            },
          };
          clips.push(clip);
          playing = clip;
          setPlaying(true);
          input.onStarted();
        },
      };
    },
  };
}

const label = children => Array.isArray(children) ? children.map(label).join("")
  : React.isValidElement(children) ? label(children.props.children) : String(children ?? "");

test("HSK 2 workbook: repeated taps on both sentence buttons share one lookup and one clip", async t => {
  const audio = player();
  const pending = [];
  const ui = await openLesson(t, "hsk-2", "01", "exercises", {
    overrides: { "@/audio/useMandarioAudio": audio },
    fetchAudio: () => new Promise(resolve => pending.push(resolve)),
  });
  await ui.press(/^都$/);
  const controls = ui.all("button").filter(b => label(b.children) === "Hear complete sentence");
  assert.equal(controls.length, 2);
  await act(async () => {
    for (let i = 0; i < 12; i++) controls[i % 2].onPress();
  });
  assert.equal(pending.length, 1);
  assert.ok(ui.button(/^Cancel loading$/));
  await ui.press(/^Hear complete sentence$/); // inline, while loading
  assert.equal(pending.length, 1);
  await act(async () => pending[0]({ url: "/first.mp3" }));
  assert.equal(audio.active.text, "我每天都上班。");
  assert.ok(ui.button(/^Pause Audio$/));
  await ui.press(/^Hear complete sentence$/); // inline, while already playing
  assert.equal(pending.length, 1);
  assert.equal(audio.clips.length, 1);
  await act(async () => audio.active.finish());
  await ui.press(/^Hear complete sentence$/);
  assert.equal(pending.length, 2, "a normal replay still starts");
  await act(async () => pending[1]({ url: "/again.mp3" }));
  assert.equal(audio.active.url, "/again.mp3");
  assert.deepEqual(ui.stampRequests, []);
});

test("The newest tap wins across a slow dock lookup, an inline example and a new word", async t => {
  const audio = player();
  const pending = [];
  const ui = await openLesson(t, "hsk-1", "02", "words", {
    overrides: { "@/audio/useMandarioAudio": audio },
    fetchAudio: () => new Promise(resolve => pending.push(resolve)),
  });
  await ui.press(/^Hear it in Chinese$/);
  await ui.press(/^Play example 他是我的朋友。$/);
  assert.equal(pending.length, 2);
  await act(async () => pending[1]({ url: "/new.mp3" }));
  assert.equal(audio.active.text, "他是我的朋友。");
  await act(async () => pending[0]({ url: "/stale.mp3" }));
  assert.equal(audio.clips.length, 1);
  assert.equal(audio.active.url, "/new.mp3");
  await ui.press(/^Play 他$/);
  assert.equal(audio.active, null, "the old example stops even before the new lookup finishes");
  await act(async () => pending[2]({ url: "/word.mp3" }));
  assert.equal(audio.active.text, "他");
  await act(async () => audio.clips[0].finish());
  await ui.press(/^Play 他$/);
  assert.equal(pending.length, 3, "a late finish cannot release the new clip's guard");
});

test("Dock cancel, pause, retry and normal replay stay explicit and count each start once", async t => {
  const audio = player();
  const pending = [];
  const ui = await openLesson(t, "hsk-1", "02", "pattern", {
    overrides: { "@/audio/useMandarioAudio": audio },
    fetchAudio: () => new Promise(resolve => pending.push(resolve)),
  });
  const dock = /^Hear it in Chinese$/;
  await ui.press(/^0.8x$/);
  await ui.press(dock);
  await ui.press(/^Cancel loading$/);
  await ui.press(dock);
  await act(async () => pending[0]({ url: "/cancelled.mp3" }));
  assert.equal(audio.clips.length, 0);
  await act(async () => pending[1]({ url: "/first.mp3" }));
  assert.equal(audio.active.rate, 0.8);
  await act(async () => audio.active.onStarted());
  assert.match(ui.text(), /Played 1 time/);
  await ui.press(/^Pause Audio$/);
  assert.equal(audio.active, null);
  await ui.press(dock);
  await act(async () => pending[2]({ url: "/second.mp3" }));
  assert.match(ui.text(), /Played 2 times/);
  await act(async () => audio.active.fail());
  await ui.press(/^Retry audio$/);
  await act(async () => pending[3]({ url: "/retry.mp3" }));
  assert.match(ui.text(), /Played 3 times/);
  await act(async () => audio.active.finish());
  assert.ok(ui.button(dock));
});
