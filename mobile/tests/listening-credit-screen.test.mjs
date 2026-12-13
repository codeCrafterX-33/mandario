import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { emptyAssistance, emptyListening, qualifiesIndependent } from "../../lib/listening-measurement.ts";
import { chooseListeningDraft } from "../src/features/listening/draft.ts";
import { listeningMeter } from "../src/features/listening/playback.ts";
import * as savedWords from "../src/features/vocabulary/savedWords.ts";
import { screen } from "./study-screen-host.mjs";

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

async function mount(t, { initial = started, respond, saveWord, episodes = [episode], draft } = {}) {
  const writes = [];
  const storage = new Map();
  if (draft) storage.set("mandario:listening:learner:drinks:v1", JSON.stringify(draft));
  let recorder;
  const ui = await screen(t, "learn/listening", async (url, options) => {
    if (url === "/api/mobile/listening") return { episodes, attempts: initial ? [initial] : [] };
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
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({}) },
    "@/features/listening/draft": { chooseListeningDraft },
    "@/features/listening/playback": { listeningMeter },
    "@/features/listening/LocalRecorder": { LocalRecorder: props => { recorder = props; return null; } },
    "expo-audio": { useAudioPlayer: () => ({}), useAudioPlayerStatus: () => ({ duration: 4 }) },
    "react-native": { AppState: { addEventListener: () => ({ remove() {} }) } },
    "@/features/vocabulary/savedWords": savedWords,
  });
  return { ...ui, writes, storage, recorder: () => recorder };
}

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
  assert.ok(!ui.button(/^Listening check$/));
  assert.ok(!ui.button(/^Start listening check$/));
  await ui.press(/^Play episode$/);
  await act(async () => { ui.plays[0].onProgress(0, 100); ui.plays[0].onProgress(99, 100); });
  assert.ok(!ui.button(/^Start listening check$/));
  await playRange(t, ui, 0, 51);
  await playRange(t, ui, 0, 51);
  assert.match(ui.text(), /51% listened/);
  await playRange(t, ui, 51, 79);
  assert.ok(!ui.button(/^Start listening check$/));
  await playRange(t, ui, 79, 80);
  await ui.press(/^Start listening check$/);
  assert.match(ui.text(), /What did Li want/);
  assert.equal(ui.writes.at(-1).listeningMeta.playedRatio, .8);
  assert.equal(ui.writes.at(-1).listeningMeta.checkStarted, true);
  assert.deepEqual(ui.writes.at(-1).firstAnswers, []);
});

test("an explicit skip freezes coverage before Q1, even if the scene is then replayed", async t => {
  const ui = await mount(t, { initial: null });
  await ui.press(/^Skip to questions$/);
  assert.equal(ui.writes.at(-1).listeningMeta.skippedAudio, true);
  await ui.press(/^Listen$/);
  await playRange(t, ui, 0, 100);
  await ui.press(/^Listening check$/);
  await ui.press(/^Water$/);
  await ui.press(/^Confirm answer$/);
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
  await ui.press(/^Confirm answer$/);
  assert.equal(ui.writes.at(-1).listeningMeta.skippedAudio, true);
});

test("slow playback can open the questions but cannot earn independent credit", async t => {
  const ui = await mount(t, { initial: null });
  await ui.press(/^Slow speed$/);
  await playRange(t, ui, 0, 85, .75);
  await ui.press(/^Start listening check$/);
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
  await ui.press(/^Speaking$/);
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
  await ui.press(/^Speaking$/);
  await ui.press(/^Show a response timer$/);
  await ui.press(/^Li$/);
  assert.match(ui.text(), /Ask for water/);
  assert.match(ui.text(), /6s/);
  assert.doesNotMatch(ui.text(), /水/);
  await act(async () => t.mock.timers.tick(7000));
  assert.match(ui.text(), /Your turn as Li/);
  assert.equal(ui.plays.length, 0);
  await ui.press(/^Show my line$/);
  assert.deepEqual(ui.writes.at(-1).speakingMeta.peekedLines, [0]);
  await ui.press(/^Continue the scene$/);
  assert.equal(ui.plays.at(-1).url, "/example.mp3");
  await act(async () => ui.plays.at(-1).onFinished());
  assert.deepEqual(ui.writes.at(-1).speakingMeta.completedRoles, ["Li"]);
});

test("opening the translation between answers records help before leaving review and precludes independent credit", async t => {
  const ui = await mount(t, { initial: null });
  await playRange(t, ui, 0, 90);
  await ui.press(/^Start listening check$/);
  await ui.press(/^Water$/);
  await ui.press(/^Confirm answer$/);
  assert.equal(qualifiesIndependent(ui.writes.at(-1).listeningMeta), true);
  await ui.press(/^Guided Review$/);
  await ui.press(/^Translation$/);
  assert.match(ui.text(), /Water, please/);
  assert.equal(ui.writes.at(-1).listeningMeta.assistedBeforeCheck, true);
  assert.equal(ui.writes.at(-1).assistanceMeta.maxTranscriptLayer, 3);
  await ui.press(/^Replay line 1$/);
  assert.equal(ui.plays.at(-1).url, "/line.mp3");
  await ui.press(/^Listening check$/);
  await ui.press(/^Li$/);
  await ui.press(/^Confirm answer$/);
  assert.deepEqual(ui.writes.at(-1).firstAnswers, [0, 1]);
  assert.equal(qualifiesIndependent(ui.writes.at(-1).listeningMeta), false);
  assert.equal(ui.writes.at(-1).assistanceMeta.replayEvents.length, 1);
  assert.match(ui.text(), /assisted/i);
  assert.match(ui.text(), /2 \/ 2 correct/);
});

for (const stage of ["Speaking", "Slow speed"]) {
  test(`${stage} marks an unfinished, resumed check as assisted`, async t => {
    const ui = await mount(t);
    if (stage === "Slow speed") await ui.press(/^Listen$/);
    await ui.press(new RegExp(`^${stage}$`));
    await ui.press(/^Listening check$/);
    await ui.press(/^Li$/);
    await ui.press(/^Confirm answer$/);
    const last = ui.writes.at(-1);
    assert.equal(last.listeningMeta.assistedBeforeCheck, true);
    if (stage === "Speaking") assert.equal(last.assistanceMeta.maxTranscriptLayer, 3);
    else assert.equal(last.assistanceMeta.slowModeUsed, true);
  });
}

test("an older unfinished check with recorded translation help cannot regain independent credit on resume", async t => {
  const ui = await mount(t, { initial: { ...started, assistanceMeta: { ...emptyAssistance(), maxTranscriptLayer: 3 } } });
  await ui.press(/^Li$/);
  await ui.press(/^Confirm answer$/);
  assert.equal(ui.writes.at(-1).listeningMeta.assistedBeforeCheck, true);
  assert.match(ui.text(), /Assisted or skipped listening check/);
});

test("the saved classification wins when the server knows this was a repeat", async t => {
  const ui = await mount(t, { respond: ({ attempt }) => ({ saved: true, attempt: {
    ...attempt, independentScore: null, listeningMeta: { ...attempt.listeningMeta, repeated: true },
  } }) });
  await ui.press(/^Li$/);
  await ui.press(/^Confirm answer$/);
  assert.match(ui.text(), /Repeat listening practice/);
  assert.doesNotMatch(ui.text(), /Independent listening check/);
});

test("post-check replay and corrections preserve first answers, and a retake is repeat practice", async t => {
  const ui = await mount(t);
  await ui.press(/^Wang$/);
  await ui.press(/^Confirm answer$/);
  await ui.press(/^Open Guided Review$/);
  await ui.press(/^Hear the clue$/);
  await ui.press(/^Li$/);
  const repaired = ui.writes.at(-1);
  assert.deepEqual(repaired.firstAnswers, [0, 0]);
  assert.deepEqual(repaired.assistanceMeta.correctedQuestions, [1]);
  assert.equal(qualifiesIndependent(repaired.listeningMeta), true);
  await ui.press(/^Listening check$/);
  assert.match(ui.text(), /Independent listening check/);
  assert.match(ui.text(), /1 \/ 2 correct/);
  await ui.press(/^Practise again$/);
  await ui.press(/^Skip to questions$/);
  await ui.press(/^Water$/);
  await ui.press(/^Confirm answer$/);
  assert.notEqual(ui.writes.at(-1).attemptId, repaired.attemptId);
  assert.equal(ui.writes.at(-1).listeningMeta.repeated, true);
  await ui.press(/^Li$/);
  await ui.press(/^Confirm answer$/);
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
  await ui.press(/^Confirm answer$/);
  for (let n = 0; n < 4; n++) {
    assert.equal(ui.storage.size, 1);
    assert.doesNotMatch(ui.text(), /Independent listening check/);
    assert.ok(!ui.button(/^Practise again$/));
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
  await ui.press(/^Confirm answer$/);
  await ui.press(/^2. Train/);
  await ui.press(/^1. Drinks/);
  assert.match(ui.text(), /Question 2 of 2/);
  await ui.press(/^Li$/);
  await ui.press(/^Confirm answer$/);
  assert.equal(ui.writes.at(-1).attemptId, ui.writes[0].attemptId);
  await ui.press(/^2. Train/);
  await ui.press(/^1. Drinks/);
  assert.match(ui.text(), /2 \/ 2 correct/);
});
