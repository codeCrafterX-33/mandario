import assert from "node:assert/strict";
import test from "node:test";
import { syncPaperAudio } from "../lib/paper-audio";

function recording() {
  let position = 0;
  let seeks = 0;
  let pauses = 0;
  return {
    audio: {
      get currentTime() { return position; },
      set currentTime(value: number) { seeks++; position = value; },
      duration: 1560,
      seeking: false,
      pause() { pauses++; },
    },
    seeks: () => seeks,
    pauses: () => pauses,
  };
}

test("buffering updates do not continually seek forward to chase the exam clock", () => {
  const { audio, seeks } = recording();
  syncPaperAudio(audio, 0, 1560, true, 300_000);
  assert.equal(audio.currentTime, 300);
  for (let now = 310_000; now < 340_000; now += 1000) {
    assert.equal(syncPaperAudio(audio, 0, 1560, false, now), 300);
  }
  assert.equal(seeks(), 1);
  syncPaperAudio(audio, 0, 1560, true, 340_000);
  assert.equal(audio.currentTime, 340);
  assert.equal(seeks(), 2);
});

test("resuming does not replace an unfinished seek or seek before metadata arrives", () => {
  const { audio, seeks } = recording();
  audio.duration = NaN;
  syncPaperAudio(audio, 0, 1560, true, 300_000);
  audio.duration = 1560;
  audio.seeking = true;
  syncPaperAudio(audio, 0, 1560, true, 300_000);
  assert.equal(seeks(), 0);
});

test("the listening deadline stops audio even when playback is behind", () => {
  const { audio, seeks, pauses } = recording();
  syncPaperAudio(audio, 0, 1560, false, 1_560_000);
  assert.equal(pauses(), 1);
  assert.equal(seeks(), 0);
});
