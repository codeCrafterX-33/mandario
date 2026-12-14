import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import { StackRouter } from "@react-navigation/routers";
import { emptyAssistance, emptyListening, qualifiesIndependent } from "../../lib/listening-measurement.ts";
import { chooseListeningDraft } from "../src/features/listening/draft.ts";
import { listeningMeter } from "../src/features/listening/playback.ts";
import * as savedWords from "../src/features/vocabulary/savedWords.ts";
import { loadModule, screen } from "./study-screen-host.mjs";

const word = { hanzi: "水", pinyin: "shuǐ", meaning: "water" };
const episode = {
  id: "drinks", trackId: "hsk-1", contentVersion: "v1", title: "Drinks", audioUrl: "/episode.mp3",
  transcript: [{ speaker: "Li", zh: "水", pinyin: "shuǐ", en: "Water, please.", tokens: [{ text: "水", word }], audioUrl: "/line.mp3" }],
  questions: [
    { prompt: "What did Li want?", options: ["Water", "Tea"], answer: 0, line: 0 },
    { prompt: "Who spoke?", options: ["Wang", "Li"], answer: 1, line: 0 },
  ],
};
const started = {
  id: "11111111-1111-4111-8111-111111111111", episodeId: episode.id, contentVersion: episode.contentVersion,
  firstAnswers: [0], nextQuestion: 1, measurementVersion: 1, independentScore: null,
  listeningMeta: { ...emptyListening(), playedRatio: .9, normalRatio: .9, checkStarted: true },
  assistanceMeta: emptyAssistance(),
};

async function mount(t, { initial = started, respond, saveWord, episodes = [episode], draft, params = {}, dimensions, history, route = "learn/listening", modules, components } = {}) {
  const writes = [];
  const storage = new Map();
  if (draft) storage.set("mandario:listening:learner:drinks:v1", JSON.stringify(draft));
  let recorder;
  const ui = await screen(t, route, async (url, options) => {
    if (url === "/api/mobile/listening") return { episodes, attempts: history ?? (initial ? [initial] : []) };
    if (url === "/api/learn/progress") return saveWord(options.body);
    assert.equal(url, "/api/learn/listening");
    const body = options.body;
    writes.push(body);
    const correct = body.firstAnswers.filter((choice, i) => choice === episode.questions[i].answer).length;
    const independent = body.firstAnswers.length === 2 && qualifiesIndependent(body.listeningMeta);
    const receipt = { saved: true, attempt: {
      id: body.attemptId, firstAnswers: body.firstAnswers, nextQuestion: body.nextQuestion,
      completedAt: body.nextQuestion === 2 ? new Date().toISOString() : null,
      measurementVersion: 1, listeningMeta: body.listeningMeta, independentScore: independent ? correct : null,
    } };
    return respond ? respond(receipt, writes.length) : receipt;
  }, {
    "@react-native-async-storage/async-storage": {
      getItem: async key => storage.get(key) ?? null,
      setItem: async (key, raw) => storage.set(key, raw),
      removeItem: async key => storage.delete(key),
    },
    "@react-navigation/native": { useIsFocused: () => true },
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({}) },
    "@/features/listening/draft": { chooseListeningDraft },
    "@/features/listening/playback": { listeningMeter },
    "@/features/listening/LocalRecorder": { LocalRecorder: props => { recorder = props; return null; } },
    "expo-audio": { useAudioPlayer: () => React.useMemo(() => ({ seekTo: async () => {} }), []), useAudioPlayerStatus: () => ({ duration: 4 }) },
    "react-native": { ...(dimensions && { useWindowDimensions: () => dimensions }), AppState: { addEventListener: () => ({ remove() {} }) } },
    "@/features/vocabulary/savedWords": savedWords,
    ...modules,
  }, components);
  return { ...ui, writes, storage, recorder: () => recorder };
}

// Same screen, gesture handlers, playback owner, meter, and React lifecycle.
// Only the native player, audio session and network/storage are substitutes.
async function mountTransport(t) {
  const players = [];
  const events = [];
  let changeState;
  function createPlayer(source) {
    const listeners = new Set();
    const player = {
      source, playing: false, muted: false, volume: 1, currentTime: 0, duration: 100, rate: 1,
      addListener(_name, callback) { listeners.add(callback); return { remove: () => listeners.delete(callback) }; },
      emit(patch = {}) {
        const status = { currentTime: this.currentTime, duration: this.duration, playing: this.playing, isLoaded: true, ...patch };
        for (const listener of listeners) listener(status);
      },
      // A positive rate really does start AVPlayer, including after pause.
      setPlaybackRate(value) { events.push(["rate", value]); this.rate = value; this.playing = true; },
      play() { events.push(["play", this.currentTime, this.muted]); this.playing = true; this.emit(); },
      pause() {
        assert.ok(!this.released, "must stop before Expo releases its shared object");
        events.push(["pause", this.currentTime]); this.playing = false; this.emit();
      },
      async seekTo(...args) { events.push(["seek", ...args]); this.currentTime = args[0]; this.emit(); },
      remove() { this.released = true; },
      release() { assert.equal(this.playing, false); this.released = true; },
      listeners,
    };
    players.push(player);
    return player;
  }
  const expo = {
    setAudioModeAsync: async () => {},
    createAudioPlayer: createPlayer,
    useAudioPlayer(source) {
      const [player] = React.useState(() => createPlayer(source));
      React.useEffect(() => () => player.release(), [player]);
      return player;
    },
    useAudioPlayerStatus(player) {
      const [status, setStatus] = React.useState({ duration: player.duration, currentTime: player.currentTime, isLoaded: true });
      React.useEffect(() => player.addListener("playbackStatusUpdate", setStatus).remove, [player]);
      return status;
    },
  };
  const audio = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": expo, "expo-speech": { speak() { assert.fail("unexpected unmuted speech"); } },
    "@/api/client": { assetUrl: url => url },
  });
  const ui = await mount(t, { initial: null, episodes: [episode, { ...episode, id: "train", title: "Train" }], modules: {
    "expo-audio": expo, "@/audio/useMandarioAudio": audio,
    "react-native": { AppState: { addEventListener(_event, callback) { changeState = callback; return { remove() {} }; } } },
  } });
  const slider = label => ui.all("view").find(view => view.accessibilityLabel === label);
  const adjust = (label, actionName) => act(async () => slider(label).onAccessibilityAction({ nativeEvent: { actionName } }));
  const jump = fraction => act(async () => {
    const label = "Playback position";
    slider(label).onLayout({ nativeEvent: { layout: { width: 1012 } } });
    const gesture = ui.all("gesture").find(item => item.children.props.accessibilityLabel === label).gesture;
    gesture.handlers.find(handler => handler.kind === "tap").config.onEnd({ x: 6 + fraction * 1000 }, true);
  });
  return { ...ui, player: players[0], players, events, slider, adjust, jump, background: () => act(async () => changeState("background")) };
}

test("the episode player seeks before Play and when paused, resumes at the selected speed and keeps gain local", async t => {
  const ui = await mountTransport(t);
  const { player, events } = ui;
  assert.deepEqual(events, []);
  await ui.adjust("Episode volume", "decrement");
  await ui.press(/^Mute episode$/);
  await ui.jump(.25);
  assert.deepEqual(events, [["seek", 25, 0, 0]]);
  assert.match(ui.text(), /0:25 \/ 1:40/);
  await ui.press(/^Play episode$/);
  assert.deepEqual(events.at(-1), ["play", 25, true]);
  await ui.press(/^Pause episode$/);
  await ui.adjust("Playback position", "increment");
  assert.equal(player.currentTime, 30);
  await ui.jump(.1);
  await ui.press(/^0.8x$/);
  await ui.press(/^Unmute episode$/);
  assert.equal(player.volume, .9);
  assert.equal(player.muted, false);
  assert.equal(player.playing, false);
  assert.equal(player.rate, 1);
  await ui.press(/^Play episode$/);
  assert.deepEqual(events.slice(-2), [["rate", .8], ["play", 10, false]]);
  await ui.jump(.8);
  assert.equal(player.playing, true);
  await ui.press(/^1.0x$/);
  assert.equal(player.rate, 1);
  assert.equal(player.currentTime, 80);
  assert.equal(ui.players.length, 1);
  await ui.background();
  assert.equal(player.playing, false);
  assert.ok(ui.button(/^Play episode$/));
  await ui.press(/^Guided Review$/);
  await ui.press(/^Hear Li · line 1$/);
  assert.ok(ui.players[1].playing);
  await ui.press(/^Mute episode$/);
  assert.equal(ui.players[1].muted, false);
  await ui.press(/^Play episode$/);
  assert.equal(ui.players[1].playing, false);
  assert.equal(player.playing, true);
});

test("small seeks, stale callbacks and jumping to the end do not earn listening credit", async t => {
  const ui = await mountTransport(t);
  let now = 0;
  t.mock.method(performance, "now", () => now);
  const { player } = ui;
  const sample = (position, status) => act(async () => {
    now += 1000;
    player.currentTime = position;
    player.emit(status);
  });
  await ui.press(/^Play episode$/);
  await sample(1);
  await ui.jump(.0125); // 250ms hop, below the normal sampler's jitter allowance
  await sample(1.25, { currentTime: 1, playing: true });
  await sample(2.25);
  await ui.jump(.95);
  await sample(95, { currentTime: 2.25 });
  await sample(96);
  await ui.jump(1);
  assert.equal(player.playing, false);
  assert.ok(!ui.button(/^Ready for the questions$/));
  await ui.press(/^Play episode$/);
  assert.equal(player.currentTime, 0);
  await ui.press(/^Skip to questions$/);
  assert.equal(ui.writes.at(-1).listeningMeta.playedRatio, .03);
  assert.equal(ui.writes.at(-1).listeningMeta.normalRatio, .03);
});

for (const paused of [false, true]) {
  test(`episode switch stops a ${paused ? "paused" : "playing"} session before release and ignores its late status`, async t => {
    const ui = await mountTransport(t);
    const { player } = ui;
    await ui.press(/^Play episode$/);
    if (paused) await ui.press(/^Pause episode$/);
    const late = [...player.listeners];
    const oldMute = ui.button(/^Mute episode$/).onPress;
    const lateTaps = ui.all("gesture").map(({ gesture, children }) => {
      children.props.onLayout({ nativeEvent: { layout: { width: 112 } } });
      return gesture.handlers.find(handler => handler.kind === "tap").config.onEnd;
    });
    assert.equal(lateTaps.length, 2);
    await ui.press(/^2\. Train/);
    assert.equal(player.released, true);
    assert.equal(player.listeners.size, 0);
    await ui.press(/^Play episode$/);
    await act(async () => {
      late.forEach(callback => callback({ playing: false, didJustFinish: true, currentTime: 100, duration: 100 }));
      oldMute();
      lateTaps.forEach(tap => tap({ x: 56 }, true));
    });
    assert.equal(player.currentTime, 0);
    assert.equal(player.volume, 1);
    assert.equal(player.muted, false);
    assert.ok(ui.button(/^Pause episode$/));
    assert.equal(ui.players.at(-1).playing, true);
    assert.deepEqual(ui.writes, []);
  });
}

test("a deliberate pause outlives the buffering timeout and failed recordings never bypass mute via speech", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = await mountTransport(t);
  await ui.press(/^Mute episode$/);
  await ui.press(/^Play episode$/);
  await ui.press(/^Pause episode$/);
  await act(async () => {
    ui.player.emit({ isBuffering: true });
    t.mock.timers.tick(20_000);
  });
  assert.doesNotMatch(ui.text(), /could not load/);
  await ui.press(/^Play episode$/);
  await act(async () => ui.player.emit({ playbackState: "failed" }));
  assert.equal(ui.player.playing, false);
  assert.match(ui.text(), /recording could not load/);
  assert.ok(ui.button(/^Play episode$/));
});

async function playRange(t, ui, start, end, rate = 1) {
  const clock = t.mock.method(performance, "now", () => now);
  let now = 0;
  try {
    await ui.press(/^Play episode$/);
    await act(async () => {
      const { onProgress } = ui.plays.at(-1);
      for (let i = start; i <= end; ++i) {
        onProgress(i, 100);
        now += 1000 / rate;
      }
    });
  } finally { clock.mock.restore(); }
}

test("no question previews: jumps, replayed ranges, and 79% are not sufficient", async t => {
  const ui = await mount(t, { initial: null });
  assert.ok(ui.button(/^Listening Check$/).accessibilityState.selected);
  assert.doesNotMatch(ui.text(), /What did Li want/);
  assert.ok(!ui.button(/^Ready for the questions$/));
  await ui.press(/^Play episode$/);
  await act(async () => { ui.plays[0].onProgress(0, 100); ui.plays[0].onProgress(99, 100); });
  assert.ok(!ui.button(/^Ready for the questions$/));
  await playRange(t, ui, 0, 51);
  await playRange(t, ui, 0, 51);
  assert.match(ui.text(), /51% of the conversation played/);
  await playRange(t, ui, 51, 79);
  assert.ok(!ui.button(/^Ready for the questions$/));
  await playRange(t, ui, 79, 80);
  await ui.press(/^Ready for the questions$/);
  assert.match(ui.text(), /What did Li want/);
  assert.equal(ui.writes.at(-1).listeningMeta.playedRatio, .8);
  assert.equal(ui.writes.at(-1).listeningMeta.checkStarted, true);
  assert.deepEqual(ui.writes.at(-1).firstAnswers, []);
});

test("an explicit skip freezes coverage before Q1, even if the scene is then replayed", async t => {
  const ui = await mount(t, { initial: null });
  await ui.press(/^Skip to questions$/);
  assert.equal(ui.writes.at(-1).listeningMeta.skippedAudio, true);
  await playRange(t, ui, 0, 100);
  await ui.press(/^Listening Check$/);
  await ui.press(/^Water$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.equal(ui.writes.at(-1).listeningMeta.playedRatio, 0);
  assert.equal(qualifiesIndependent(ui.writes.at(-1).listeningMeta), false);
});

test("a saved but unanswered check resumes at Q1, even after an interrupted first save", async t => {
  const draft = { id: started.id, answers: [], time: 1, measured: true, coverage: started.listeningMeta,
    assistance: emptyAssistance(), speaking: { shadowedLines: [], recordedLines: [], peekedLines: [], completedRoles: [] } };
  const ui = await mount(t, { initial: null, draft });
  assert.match(ui.text(), /What did Li want/);
  await ui.press(/Couldn’t save progress/);
  assert.equal(ui.writes.at(-1).attemptId, draft.id);
  assert.equal(ui.writes.at(-1).listeningMeta.normalRatio, .9);
  assert.equal(ui.storage.size, 0);
});

test("mobile-only and remote starts with no answers preserve skipped status", async t => {
  const ui = await mount(t, { initial: { ...started, firstAnswers: [], nextQuestion: 0,
    listeningMeta: { ...emptyListening(), checkStarted: true, skippedAudio: true } } });
  assert.match(ui.text(), /What did Li want/);
  await ui.press(/^Water$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.equal(ui.writes.at(-1).listeningMeta.skippedAudio, true);
});

test("slow playback can open the questions but cannot earn independent credit", async t => {
  const ui = await mount(t, { initial: null });
  await ui.press(/^0.8x$/);
  await playRange(t, ui, 0, 85, .8);
  assert.equal(ui.plays.at(-1).rate, .8);
  await ui.press(/^Ready for the questions$/);
  assert.equal(ui.writes.at(-1).listeningMeta.normalRatio, 0);
  assert.equal(ui.writes.at(-1).listeningMeta.assistedBeforeCheck, true);
  assert.equal(ui.writes.at(-1).listeningMeta.skippedAudio, false);
});

test("the episode selector can collapse without losing the active check", async t => {
  const ui = await mount(t);
  await ui.press(/^Hide episodes$/);
  assert.ok(!ui.button(/^1\. Drinks/));
  assert.match(ui.text(), /Question 2 of 2/);
  await ui.press(/^Show episodes$/);
  assert.ok(ui.button(/^1\. Drinks/));
  assert.deepEqual(ui.writes, []);
});

const cafe = {
  ...episode, intentCues: ["Ask for water"], speakingChallenge: { cue: 0, example: 1, task: "Order a drink and ask its price." },
  transcript: [...episode.transcript, { speaker: "Lin", zh: "好", en: "OK", audioUrl: "/example.mp3" }],
};

test("free response plays the cue but compares and credits the following example", async t => {
  const ui = await mount(t, { episodes: [cafe] });
  await ui.press(/^Speaking Studio$/);
  await ui.press(/^Speaking challenge$/);
  assert.match(ui.text(), /Order a drink and ask its price/);
  assert.doesNotMatch(ui.text(), /Water, please/);
  await ui.press(/^Hear Li$/);
  assert.equal(ui.plays.at(-1).url, "/line.mp3");
  await ui.press(/^Show the meaning$/);
  assert.match(ui.text(), /Water, please/);
  assert.equal(ui.recorder().modelUrl, "/example.mp3");
  await act(async () => ui.recorder().onRecorded());
  assert.deepEqual(ui.writes.at(-1).speakingMeta.recordedLines, [1]);
  assert.equal(ui.writes.at(-1).listeningMeta.assistedBeforeCheck, true);
});

test("role-play uses intent cues and an optional timer, not an auto-advancing deadline", async t => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const ui = await mount(t, { episodes: [cafe] });
  await ui.press(/^Speaking Studio$/);
  await ui.press(/^Role-play$/);
  await ui.press(/^Show a response timer$/);
  await ui.press(/^Start role-play$/);
  assert.match(ui.text(), /Ask for water/);
  assert.match(ui.text(), /6s/);
  assert.doesNotMatch(ui.text(), /水/);
  await act(async () => t.mock.timers.tick(7000));
  assert.match(ui.text(), /Your turn as Li/);
  assert.equal(ui.plays.length, 0);
  await ui.press(/^Peek at the Chinese$/);
  assert.deepEqual(ui.writes.at(-1).speakingMeta.peekedLines, [0]);
  await ui.press(/^Continue turn →$/);
  assert.equal(ui.plays.at(-1).url, "/example.mp3");
  await act(async () => ui.plays.at(-1).onFinished());
  assert.deepEqual(ui.writes.at(-1).speakingMeta.completedRoles, ["Li"]);
});

test("opening the translation between answers records help before leaving review and precludes independent credit", async t => {
  const ui = await mount(t, { initial: null });
  await playRange(t, ui, 0, 90);
  await ui.press(/^Ready for the questions$/);
  await ui.press(/^Water$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.equal(qualifiesIndependent(ui.writes.at(-1).listeningMeta), true);
  await ui.press(/^Guided Review$/);
  await ui.press(/^Transcript: Chinese$/);
  await ui.press(/^With English$/);
  assert.match(ui.text(), /Water, please/);
  assert.equal(ui.writes.at(-1).listeningMeta.assistedBeforeCheck, true);
  assert.equal(ui.writes.at(-1).assistanceMeta.maxTranscriptLayer, 3);
  await ui.press(/^Hear Li · line 1$/);
  assert.equal(ui.plays.at(-1).url, "/line.mp3");
  await ui.press(/^Listening Check$/);
  await ui.press(/^Li$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.deepEqual(ui.writes.at(-1).firstAnswers, [0, 1]);
  assert.equal(qualifiesIndependent(ui.writes.at(-1).listeningMeta), false);
  assert.equal(ui.writes.at(-1).assistanceMeta.replayEvents.length, 1);
  assert.match(ui.text(), /assisted/i);
  assert.match(ui.text(), /2 \/ 2 correct/);
});

for (const stage of ["Speaking Studio", "0.8x"]) {
  test(`${stage} marks an unfinished, resumed check as assisted`, async t => {
    const ui = await mount(t);
    await ui.press(new RegExp(`^${stage}$`));
    await ui.press(/^Listening Check$/);
    await ui.press(/^Li$/);
    await ui.press(/^(Save answer & next question|Finish listening check)$/);
    const last = ui.writes.at(-1);
    assert.equal(last.listeningMeta.assistedBeforeCheck, true);
    if (stage === "Speaking Studio") assert.equal(last.assistanceMeta.maxTranscriptLayer, 3);
    else assert.equal(last.assistanceMeta.slowModeUsed, true);
  });
}

test("an older unfinished check with recorded translation help cannot regain independent credit on resume", async t => {
  const ui = await mount(t, { initial: { ...started, assistanceMeta: { ...emptyAssistance(), maxTranscriptLayer: 3 } } });
  await ui.press(/^Li$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.equal(ui.writes.at(-1).listeningMeta.assistedBeforeCheck, true);
  assert.match(ui.text(), /Assisted or skipped listening check/);
});

test("the saved classification wins when the server knows this was a repeat", async t => {
  const ui = await mount(t, { respond: ({ attempt }) => ({ saved: true, attempt: {
    ...attempt, independentScore: null, listeningMeta: { ...attempt.listeningMeta, repeated: true },
  } }) });
  await ui.press(/^Li$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.match(ui.text(), /Repeat listening practice/);
  assert.doesNotMatch(ui.text(), /Independent listening check/);
});

test("post-check replay and corrections preserve first answers, and a retake is repeat practice", async t => {
  const ui = await mount(t);
  await ui.press(/^Wang$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  await ui.press(/^Open Guided Review$/);
  await ui.press(/^Hear the clue$/);
  await ui.press(/^Li$/);
  const repaired = ui.writes.at(-1);
  assert.deepEqual(repaired.firstAnswers, [0, 0]);
  assert.deepEqual(repaired.assistanceMeta.correctedQuestions, [1]);
  assert.equal(qualifiesIndependent(repaired.listeningMeta), true);
  await ui.press(/^Listening Check$/);
  assert.match(ui.text(), /Independent listening check/);
  assert.match(ui.text(), /1 \/ 2 correct/);
  await ui.press(/^Start another listening attempt$/);
  await ui.press(/^Skip to questions$/);
  await ui.press(/^Water$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.notEqual(ui.writes.at(-1).attemptId, repaired.attemptId);
  assert.equal(ui.writes.at(-1).listeningMeta.repeated, true);
  await ui.press(/^Li$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.match(ui.text(), /Repeat listening practice/);
  assert.doesNotMatch(ui.text(), /Independent listening check/);
});

test("failed, negative and mismatched receipts keep the answer draft until confirmed", async t => {
  const ui = await mount(t, { respond: (receipt, n) => {
    if (n === 1) throw new Error("offline");
    if (n === 2) return { saved: false };
    if (n === 3) return { saved: true, attempt: { id: "other" } };
    if (n === 4) return { saved: true, attempt: { ...receipt.attempt, firstAnswers: [0] } };
    return receipt;
  } });
  await ui.press(/^Li$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  for (let n = 0; n < 4; n++) {
    assert.equal(ui.storage.size, 1);
    assert.doesNotMatch(ui.text(), /Independent listening check/);
    assert.ok(!ui.button(/^Start another listening attempt$/));
    await ui.press(/Couldn’t save progress/);
  }
  assert.equal(ui.storage.size, 0);
  assert.deepEqual(ui.writes, Array(5).fill(ui.writes[0]));
  assert.match(ui.text(), /Independent listening check/);
});

test("saving a transcript word requires a positive sync receipt", async t => {
  let requests = 0;
  const ui = await mount(t, { saveWord: () => ({ synced: ++requests > 1 }) });
  const bank = ["mobile-word-bank"];
  ui.client.setQueryData(bank, { savedWords: [] });
  await ui.press(/^Guided Review$/);
  const token = ui.all("text").flatMap(view => view.children).find(node => node?.props?.children === "水");
  await act(async () => token.props.onPress());
  await ui.press(/^Save word$/);
  assert.doesNotMatch(ui.text(), /Saved to your word bank/);
  assert.deepEqual(ui.client.getQueryData(bank).savedWords, []);
  await ui.press(/^Retry saving word$/);
  assert.match(ui.text(), /Saved to your word bank/);
  assert.deepEqual(ui.client.getQueryData(bank).savedWords, [word]);
  assert.equal(ui.client.getQueryState(bank).isInvalidated, true);
});


test("switching episodes restores the acknowledged question and keeps the same attempt", async t => {
  const ui = await mount(t, { initial: null, episodes: [episode, { ...episode, id: "train", title: "Train" }] });
  await ui.press(/^Skip to questions$/);
  await ui.press(/^Water$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  await ui.press(/^2. Train/);
  await ui.press(/^1. Drinks/);
  assert.match(ui.text(), /Question 2 of 2/);
  await ui.press(/^Li$/);
  await ui.press(/^(Save answer & next question|Finish listening check)$/);
  assert.equal(ui.writes.at(-1).attemptId, ui.writes[0].attemptId);
  await ui.press(/^2. Train/);
  await ui.press(/^1. Drinks/);
  assert.match(ui.text(), /2 \/ 2 correct/);
});

const levels = [
  episode,
  { ...episode, trackId: "hsk-2", id: "call", title: "A morning call", lessonLabel: "Lesson 1 · A day with room to breathe", imageUrl: "/call.webp" },
  { ...episode, trackId: "hsk-2", id: "after", title: "After school", lessonLabel: "Lesson 2 · Find your shared rhythm", imageUrl: "/after.webp" },
  ...[3, 4, 5, 6].map(level => ({ ...episode, trackId: "hsk-" + level, id: "lab" + level })),
];

test("the HSK route opens the right scene, counts only this edition and changes cassettes without writing progress", async t => {
  const completed = { ...started, completedAt: "2026-05-20T12:00:00Z", episodeId: "call", firstAnswers: [0, 1], nextQuestion: 2 };
  const ui = await mount(t, {
    route: "learn/hsk/listening", episodes: levels, params: { track: "hsk-2", episode: "2" },
    history: [{ ...completed, episodeId: "after", contentVersion: "old" }, completed, { ...completed, id: "repeat" }],
  });
  assert.ok(ui.button(/^HSK 2$/).accessibilityState.selected);
  assert.equal(ui.all("image")[0].source.uri, "https://example.test/after.webp");
  assert.ok(ui.button(/^2\. After school, Lesson 2$/).accessibilityState.selected);
  assert.match(ui.text(), /1\/2 done/);
  assert.ok(ui.button(/^Listening Check$/).accessibilityState.selected);
  assert.ok(ui.button(/^1\.0x$/).accessibilityState.selected);
  for (const label of ["Guided Review", "Speaking Studio", "0.8x", "Play episode"]) assert.ok(ui.button(new RegExp(`^${label}$`)));
  await ui.press(/^Hide episodes$/);
  assert.equal(ui.all("scroll").filter(view => view.horizontal).length, 0);
  assert.equal(ui.button(/^2\. After school/), undefined);
  await ui.press(/^Show episodes$/);
  await ui.press(/^1\. A morning call, Lesson 1, Completed$/);
  assert.equal(ui.all("image")[0].source.uri, "https://example.test/call.webp");
  assert.match(ui.text(), /Listening Check complete/);
  await ui.press(/^2\. After school/);
  assert.doesNotMatch(ui.text(), /Listening Check complete/);
  await ui.press(/^HSK 1$/);
  assert.equal(ui.button(/^2\. After school/), undefined);
  assert.equal(ui.button(/^1\. Drinks/).accessibilityState.selected, true);
  assert.deepEqual(ui.writes, []);
});

test("Listening Lab centers its level and title, keeps HSK Back, and lets tapes span the safe viewport", async t => {
  const actions = [];
  const flatten = style => Object.assign({}, ...[style].flat());
  for (const left of [0, 47]) {
    const ui = await mount(t, {
      initial: null, episodes: levels, dimensions: { width: 390, height: 844, fontScale: 1 },
      modules: {
        "./usePreviousPage": { usePreviousPage: () => ({ routeName: left ? "(tabs)" : "learn/levels", label: "HSK Levels", goBack: () => actions.push("back") }) },
        "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({ dismissTo: path => actions.push(path) }) },
        "react-native-safe-area-context": { useSafeAreaInsets: () => ({ left, right: 0, top: 0, bottom: 0 }) },
        "lucide-react-native": { ChevronLeft: () => null },
      },
      components: { "@/components/StudioHeader": "../src/components/StudioHeader.tsx" },
    });
    await ui.press(/^HSK 2$/);
    for (const line of ["HSK 2", "Listening Lab"]) {
      const matches = ui.all("text").filter(node => node.children === line);
      assert.equal(matches.length, 1);
      assert.equal(flatten(matches[0].style).textAlign, "center");
    }
    assert.equal(ui.button(/^Back to HSK Levels$/).style.width, 48);
    assert.equal(ui.all("view").some(v => v.testID === "studio-header-painting"), false);
    const shell = ui.all("scroll").find(node => !node.horizontal);
    assert.equal(flatten(shell.contentContainerStyle).width, 390 - 2 * left);
    const strip = ui.all("scroll").find(node => node.horizontal);
    const content = flatten(strip.contentContainerStyle);
    assert.equal(content.paddingHorizontal ?? content.padding ?? 0, 0);
    const tape = flatten(ui.button(/^1\. A morning call/).style({ pressed: false }));
    assert.equal(strip.snapToInterval, tape.width + content.gap);
    assert.equal(tape.marginHorizontal ?? tape.margin ?? 0, 0);
    await ui.press(/^Back to HSK Levels$/);
  }
  assert.deepEqual(actions, ["back", "/learn/levels"]);
});

test("Back from either Listening Lab entry removes it before reopening from the HSK shelf", async t => {
  const shelf = "learn/levels";
  const canonical = "learn/hsk/listening";
  const stack = StackRouter({});
  const options = {
    routeNames: ["(tabs)", shelf, "learn/books", "learn/listening", canonical],
    routeParamList: {}, routeGetIdList: {},
  };
  // Use the installed stack reducer for the events Expo Router dispatches.
  for (const route of ["learn/listening", canonical]) {
    let state = stack.getInitialState(options);
    const dispatch = (type, name) => {
      state = stack.getStateForAction(state, { type, target: state.key, payload: { name } }, options);
    };
    const tabs = state.routes[0];
    tabs.state = { index: 1, routes: [{ name: "index" }, { name: "learn" }] };
    if (route === canonical) {
      dispatch("PUSH", shelf);
      dispatch("PUSH", "learn/books");
    }
    dispatch("PUSH", route);
    const ui = await mount(t, {
      route, initial: null, episodes: levels,
      modules: {
        "./usePreviousPage": { usePreviousPage: () => ({
          routeName: state.routes[state.index - 1]?.name,
          label: "Home", goBack: () => dispatch("GO_BACK"),
        }) },
        "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({
          dismissTo: path => dispatch("POP_TO", path.slice(1)),
          push: path => dispatch("PUSH", path.slice(1)),
        }) },
        "lucide-react-native": { ChevronLeft: () => null },
      },
      components: { "@/components/StudioHeader": "../src/components/StudioHeader.tsx" },
    });
    await ui.press(/^Back to HSK Levels$/);
    assert.deepEqual(state.routes.map(r => r.name), ["(tabs)", shelf]);
    assert.equal(state.routes[0], tabs);
    const originalShelf = state.routes[1];
    dispatch("PUSH", canonical);
    assert.equal(state.routes[state.index].name, canonical);
    dispatch("GO_BACK");
    assert.equal(state.routes[state.index], originalShelf);
  }
});

test("the six HSK labels wrap on a small large-text phone and no entrance runs under Reduce Motion", async t => {
  const ui = await mount(t, { episodes: levels, initial: null, dimensions: { width: 320, height: 568, fontScale: 1.8 } });
  const levelStyle = ui.button(/^HSK 6$/).style({ pressed: false });
  assert.equal(Object.assign({}, ...levelStyle).minWidth, 44);
  assert.ok(ui.all("view").every(view => view.entering == null && view.layout == null));
  await ui.press(/^HSK 2$/);
  await ui.press(/^2\. After school/);
  assert.ok(ui.button(/^2\. After school/).accessibilityState.selected);
  assert.deepEqual(ui.writes, []);
});

test("Speaking line selection, recorder lock and transcript layers preserve the actual line", async t => {
  const ui = await mount(t, { episodes: [cafe, { ...episode, id: "train", title: "Train" }], initial: null });
  await ui.press(/^Speaking Studio$/);
  await ui.press(/^Practise a line: Line 1 · Li$/);
  await ui.press(/^Line 2 · Lin$/);
  assert.equal(ui.recorder().modelUrl, "/example.mp3");
  await ui.press(/^I practised this line aloud$/);
  assert.deepEqual(ui.writes.at(-1).speakingMeta.shadowedLines, [1]);
  await act(async () => ui.recorder().onRecordingChange(true));
  for (const label of [/^HSK 1$/, /^2\. Train/, /^Guided Review$/, /^0\.8x$/, /^Role-play$/, /^Play episode$/]) {
    assert.equal(ui.button(label), undefined, "disabled while recording: " + label);
  }
  await act(async () => ui.recorder().onRecordingChange(false));
  await ui.press(/^Guided Review$/);
  await ui.press(/^Transcript: Chinese$/);
  await ui.press(/^Chinese and pinyin$/);
  assert.match(ui.text(), /shuǐ/);
  assert.doesNotMatch(ui.text(), /Water, please/);
  await ui.press(/^Hear Li · line 1$/);
  await ui.press(/^Next line$/);
  assert.equal(ui.plays.at(-1).url, "/example.mp3");
  await ui.press(/^Loop this line: off$/);
  await ui.press(/^Close line controls$/);
  const plays = ui.plays.length;
  await act(async () => ui.plays.at(-1).onFinished());
  assert.equal(ui.plays.length, plays);
  await ui.press(/^Transcript: Chinese and pinyin$/);
  await ui.press(/^Audio only$/);
  assert.doesNotMatch(ui.text(), /shuǐ|水|Water, please/);
  assert.ok(ui.button(/^Hear Li · line 1$/));
  assert.deepEqual(ui.writes.at(-1).firstAnswers, []);
});
