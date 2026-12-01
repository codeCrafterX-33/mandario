import assert from "node:assert/strict";
import test from "node:test";
import { beginExamAfterAudio, createPaperAudioSync, syncPaperAudio } from "../lib/paper-audio";
import { getRemainingSecondsFromDeadline, getServerNowMs } from "../lib/exam-timer";
import { getPaperPhase, type PaperConfig } from "../lib/hsk-paper";

function recording(initial?: { duration?: number; currentTime?: number; readyState?: number; paused?: boolean }) {
  let position = initial?.currentTime ?? 0;
  let seeks = 0;
  let pauses = 0;
  return {
    audio: {
      get currentTime() { return position; },
      set currentTime(value: number) { seeks++; position = value; },
      duration: initial?.duration ?? 1560,
      seeking: false,
      readyState: initial?.readyState ?? 4,
      paused: initial?.paused ?? true,
      pause() { this.paused = true; pauses++; },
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

test("a listening attempt is created only after playback starts", async () => {
  let played!: () => void;
  const playback = new Promise<void>(resolve => { played = resolve; });
  let begins = 0;
  const result = beginExamAfterAudio({ play: () => playback }, async () => {
    begins++;
    return "/exam/paper/attempt";
  });
  await Promise.resolve();
  assert.equal(begins, 0);
  played();
  assert.equal(await result, "/exam/paper/attempt");
  assert.equal(begins, 1);
});

test("blocked or failed playback never starts the exam timer", async () => {
  let begins = 0;
  await assert.rejects(beginExamAfterAudio({ play: async () => { throw new Error("Audio blocked"); } }, async () => {
    begins++;
    return "/exam/paper/attempt";
  }), /Audio blocked/);
  assert.equal(begins, 0);
});

test("an exam without a listening track starts after the briefing", async () => {
  assert.equal(await beginExamAfterAudio(null, async () => "/exam/quiz/attempt"), "/exam/quiz/attempt");
});

test("refresh/resume seeks to elapsed position when metadata arrives after play() already cleared paused", () => {
  const { audio, seeks } = recording({ duration: Number.NaN, readyState: 0, paused: true });
  const controller = createPaperAudioSync(audio, 0, 1560);

  // Initial mount sync before metadata arrives queues a pending seek.
  const initial = controller.sync(true, 1_213_000);
  assert.equal(seeks(), 0);
  assert.equal(initial.pendingSeek, true);

  // play() synchronously sets paused = false before loadedmetadata fires.
  audio.paused = false;
  controller.requestSeek();
  assert.equal(controller.sync(false, 1_213_000).pendingSeek, true);
  assert.equal(seeks(), 0);

  // loadedmetadata arrives later while audio is already playing (paused === false).
  audio.duration = 1560;
  audio.readyState = 1;
  const afterMeta = controller.sync(false, 1_213_000);
  assert.equal(afterMeta.sought, true);
  assert.equal(afterMeta.pendingSeek, false);
  assert.equal(audio.currentTime, 1213);
  assert.equal(seeks(), 1);

  // Subsequent timeupdate/interval ticks while buffering do not re-seek.
  for (let t = 1_214_000; t <= 1_245_000; t += 1000) {
    assert.equal(controller.sync(false, t).sought, false);
  }
  assert.equal(seeks(), 1);
});

test("briefing-to-exam handoff keeps playing without seeking when drift is within 2 seconds", () => {
  const { audio, seeks } = recording({ duration: 1560, currentTime: 1.4, readyState: 4, paused: false });
  const controller = createPaperAudioSync(audio, 0, 1560);
  const result = controller.sync(true, 2_000);
  assert.equal(result.sought, false);
  assert.equal(result.pendingSeek, false);
  assert.equal(seeks(), 0);
  assert.equal(audio.currentTime, 1.4);
});

test("resuming with already-playing audio and large drift seeks once to elapsed exam time", () => {
  const { audio, seeks } = recording({ duration: 1560, currentTime: 278, readyState: 4, paused: false });
  const controller = createPaperAudioSync(audio, 0, 1560);
  const result = controller.sync(true, 1_213_000);
  assert.equal(result.sought, true);
  assert.equal(result.pendingSeek, false);
  assert.equal(seeks(), 1);
  assert.equal(audio.currentTime, 1213);
});

test("pending seek waits for in-flight seeking to finish and completes on seeked", () => {
  const { audio, seeks } = recording({ duration: 1560, currentTime: 0, readyState: 4, paused: false });
  audio.seeking = true;
  const controller = createPaperAudioSync(audio, 0, 1560);
  const whileSeeking = controller.sync(true, 300_000);
  assert.equal(whileSeeking.sought, false);
  assert.equal(whileSeeking.pendingSeek, true);
  assert.equal(seeks(), 0);

  audio.seeking = false;
  const afterSeeked = controller.sync(false, 300_000);
  assert.equal(afterSeeked.sought, true);
  assert.equal(afterSeeked.pendingSeek, false);
  assert.equal(audio.currentTime, 300);
  assert.equal(seeks(), 1);
});

test("listening deadline stops audio, clears pending seek, and never seeks", () => {
  const { audio, seeks, pauses } = recording({ duration: 1560, currentTime: 278, readyState: 4, paused: false });
  const controller = createPaperAudioSync(audio, 0, 1560);
  controller.requestSeek();
  const result = controller.sync(false, 1_560_000);
  assert.equal(result.ended, true);
  assert.equal(result.pendingSeek, false);
  assert.equal(pauses(), 1);
  assert.equal(seeks(), 0);
});

test("server clock offset preserves original deadline and section transitions", () => {
  const serverStartMs = 1_000_000;
  const config: PaperConfig = {
    code: "H20901",
    audioUrl: "/api/exam-media/hsk-2-h20901/listening.mp3",
    listeningSeconds: 1560,
    transferSeconds: 180,
    readingSeconds: 1860,
  };
  const deadlineMs = serverStartMs + 3_600_000;
  // Client clock is 5 minutes behind server clock.
  const clientNowMs = serverStartMs + 1_260_000;
  const clockOffsetMs = 300_000;
  const alignedNowMs = getServerNowMs(clockOffsetMs, clientNowMs);

  assert.equal(getRemainingSecondsFromDeadline(deadlineMs, alignedNowMs), 2040);
  assert.equal(getPaperPhase(config, serverStartMs, alignedNowMs).phase, "TRANSFER");
  assert.equal(getPaperPhase(config, serverStartMs, serverStartMs + 1_740_000).phase, "READING");
  assert.equal(getPaperPhase(config, serverStartMs, deadlineMs).phase, "FINISHED");
});
