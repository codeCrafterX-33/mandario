import { test } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ToneSheet, playRecording } from "../app/learn/characters/tones/ToneContrast";
import { createToneDrill, type ToneDrillView } from "../lib/tone-contrast";

test("web shows two disabled options and no written answer before listening, then a replayable pair", async () => {
  let view: ToneDrillView | null = null;
  const drill = createToneDrill({
    read: () => JSON.stringify({ order: [0,1,2,3,4,5,6,7], first: [], retry: null, revealed: false }),
    save: () => {},
    play: (_url, ended) => { ended(); return () => {}; },
  }, v => { view = v; });
  const html = () => renderToStaticMarkup(React.createElement(ToneSheet, { drill, view }));
  assert.match(html(), /Loading tone practice/);
  await drill.open();
  assert.match(html(), /Play recording/);
  assert.doesNotMatch(html(), /七|气|qī|qì|seven|breath|\.mp3/);
  assert.equal(html().match(/disabled=""/g)?.length, 2);
  drill.play();
  assert.doesNotMatch(html(), /disabled=""|七|气|qī|qì/);
  drill.choose(4);
  assert.match(html(), /You heard the first tone/);
  assert.match(html(), /七.*qī.*seven/);
  assert.match(html(), /气.*qì.*air, breath/);
  assert.match(html(), /Next sound/);
  drill.next();
  assert.doesNotMatch(html(), /七|气|qī|qì/);
});

test("the web audio adapter cancels an old take, stops on error and never falls back to speech", async t => {
  const clips: AudioMock[] = [];
  class AudioMock {
    paused = false;
    currentTime = 0;
    onended: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(readonly src: string) { clips.push(this); }
    play() { return Promise.resolve(); }
    pause() { this.paused = true; }
  }
  const old = Object.getOwnPropertyDescriptor(globalThis, "Audio");
  Object.assign(globalThis, { Audio: AudioMock });
  t.after(() => { if (old) Object.defineProperty(globalThis, "Audio", old); else Reflect.deleteProperty(globalThis, "Audio"); });
  let successes = 0, failures = 0;
  const start = () => playRecording("fake.mp3", () => successes++, () => failures++);
  const stop = start();
  stop();
  assert.equal(clips.at(-1)!.paused, true);
  assert.equal(clips.at(-1)!.onended, null);
  start();
  clips.at(-1)!.onerror?.();
  assert.equal(clips.at(-1)!.paused, true);
  assert.equal(failures, 1);
  start();
  clips.at(-1)!.onended?.();
  assert.equal(successes, 1);
});
