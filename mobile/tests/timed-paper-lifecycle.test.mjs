import assert from "node:assert/strict";
import test from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import { createAttemptSync } from "../src/features/exam/attemptSync.ts";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

const listening = { audioUrl: "/api/exam-media/sample/listening.mp3", listeningSeconds: 60 };
const epoch = Date.parse("2025-01-05T10:00:00Z");
const paper = {
  attemptId: "paper", status: "IN_PROGRESS", exam: { title: "Practice" }, serverNow: epoch + 15_000,
  startedAt: new Date(epoch).toISOString(), expiresAt: new Date(epoch + 90_000).toISOString(),
  progressRevision: 4, currentQuestionIndex: 0, selectedAnswers: {}, reviewQuestionIds: [],
  paper: listening, paperPhases: [
    { name: "LISTENING", endsAt: epoch + 60_000, editable: ["LISTENING"] },
    { name: "READING", endsAt: epoch + 90_000, editable: ["READING"] },
  ],
  questions: [{ id: 1, section: "LISTENING", question: "Test item", options: ["Yes", "No"] }],
};

function media() {
  const listeners = new Set();
  const events = [];
  const player = {
    currentStatus: { isLoaded: false, currentTime: 0, duration: 0, playing: false, isBuffering: true },
    addListener(_type, listener) { listeners.add(listener); return { remove: () => listeners.delete(listener) }; },
    play() { events.push("play"); },
    pause() { events.push("pause"); },
    remove() { events.push("remove"); },
    async seekTo(time) { events.push(["seek", time]); },
    emit(changes) {
      Object.assign(this.currentStatus, changes);
      for (const listener of listeners) listener(this.currentStatus);
    },
  };
  const active = new Set();
  return {
    events, player,
    async change(status) { await act(async () => { for (const cb of active) cb(status); }); },
    overrides: {
      "react-native": { AppState: { currentState: "active", addEventListener(_key, cb) {
        active.add(cb); return { remove: () => active.delete(cb) };
      } } },
      "@react-navigation/native": { useIsFocused: () => true },
      "expo-audio": {
        setAudioModeAsync: async () => {},
        createAudioPlayer(source) { events.push(["create", source]); return player; },
      },
      "@/features/exam/attemptSync": { createAttemptSync },
      "@/features/exam/timedPaper": timedPaper,
      "@/features/exam/attemptRecovery": { readLocalAttemptBackup: async () => null, storeLocalAttemptBackup: async () => {} },
      "lucide-react-native": { Flag: () => null, Grid: () => null, Volume2: () => null },
    },
  };
}

async function intro(t, detail, post) {
  const sound = media();
  const routes = [];
  const api = async (url, options) => {
    if (options.method === "POST") return post();
    return { exam: { title: "Practice", slug: "sample", subjects: ["LISTENING"] }, ...detail };
  };
  const ui = await screen(t, "exam/[slug]/index", api, {
    ...sound.overrides,
    "expo-router": { useLocalSearchParams: () => ({ slug: "sample" }), useRouter: () => ({ push: path => routes.push(path) }) },
  });
  return { ...ui, ...sound, routes };
}

test("timing waits for protected playback, not a play request or buffering", async t => {
  let starts = 0;
  const ui = await intro(t, { listening }, () => {
    starts++;
    return { attemptId: "paper", slug: "sample", resumed: true };
  });
  await act(async () => { void ui.button(/begin timed|start listening/i).onPress(); });
  assert.equal(starts, 0);
  assert.equal(ui.events[0][1].headers.Authorization, "Bearer session-test");
  await act(async () => ui.player.emit({ isLoaded: true, duration: 60, playing: true, isBuffering: true }));
  assert.equal(starts, 0);
  await act(async () => ui.player.emit({ currentTime: 0.25, isBuffering: false }));
  assert.equal(starts, 1);
  assert.equal(ui.routes.length, 1);
  assert.ok(ui.events.includes("remove"), "a concurrent start must not hand off a fresh track");
});

test("failed audio or leaving during setup never creates a timed attempt", async t => {
  let starts = 0;
  const ui = await intro(t, { listening }, () => { starts++; return { attemptId: "paper", slug: "sample" }; });
  await act(async () => { void ui.button(/begin timed|start listening/i).onPress(); });
  await act(async () => ui.player.emit({ playbackState: "failed" }));
  assert.equal(starts, 0);
  assert.match(ui.text(), /not started|hasn’t started/i);
  await act(async () => { void ui.button(/begin timed|start listening|retry audio/i).onPress(); });
  await ui.change("background");
  await act(async () => ui.player.emit({ isLoaded: true, playing: true, currentTime: 2, isBuffering: false }));
  assert.equal(starts, 0);
  assert.equal(ui.routes.length, 0);
});

test("a paper without timed audio starts normally", async t => {
  const ui = await intro(t, { listening: null }, () => ({ attemptId: "new", slug: "sample" }));
  await ui.press(/begin timed|start exam/i);
  assert.deepEqual(ui.events, []);
  assert.match(ui.routes[0], /attemptId=new/);
});

test("an active paper resumes without starting another track or timer", async t => {
  let starts = 0;
  const ui = await intro(t, { listening, activeAttempt: { attemptId: "live" } }, () => { starts++; });
  await ui.press(/resume/i);
  assert.equal(starts, 0);
  assert.deepEqual(ui.events, []);
  assert.match(ui.routes[0], /attemptId=live/);
});

test("an untrusted listening URL is never sent the session token and cannot start a timer", async t => {
  let starts = 0;
  const ui = await intro(t, { listening: { ...listening, audioUrl: "https://external.invalid/recording.mp3" } }, () => { starts++; });
  await ui.press(/start listening/i);
  assert.equal(starts, 0);
  assert.deepEqual(ui.events, []);
  assert.match(ui.text(), /not started/i);
});

function attempt(t, sound, server, writes) {
  const router = { replace: () => {} };
  const getToken = async () => "test-token";
  return screen(t, "exam/[slug]/attempt", async (_url, options) => {
    if (!options.method) return structuredClone(server);
    writes.push(options);
    throw new Error("Offline");
  }, {
    ...sound.overrides,
    "expo-router": { useLocalSearchParams: () => ({ slug: "sample", attemptId: "paper" }), useRouter: () => router },
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ getToken, userId: "user" }) },
  }, { "@/features/exam/ExamQuestionContent": "../src/features/exam/ExamQuestionContent.tsx" });
}

test("fresh start hands off a single stream; interruption retries at the running clock, never from zero", async t => {
  let now = epoch - 86_400_000;
  t.mock.method(Date, "now", () => now);
  let starts = 0;
  const sound = await intro(t, { listening }, () => {
    starts++;
    return { attemptId: "paper", slug: "sample", resumed: false };
  });
  await act(async () => {
    const start = sound.button(/start listening/i).onPress;
    void start();
    void start();
  });
  await act(async () => sound.player.emit({ playing: true, isLoaded: true, isBuffering: false, duration: 60, currentTime: 0.3 }));
  const writes = [];
  const ui = await attempt(t, sound, { ...paper, serverNow: epoch + 300 }, writes);
  assert.deepEqual(sound.events.map(event => Array.isArray(event) ? event[0] : event), ["create", "play"]);
  assert.match(ui.text(), /listening audio playing/i);
  assert.equal(starts, 1);
  await act(async () => sound.player.emit({ playing: false }));
  assert.ok(sound.events.includes("remove"));
  now += 12_000;
  await ui.press(/retry at the current exam time/i);
  assert.deepEqual(sound.events.slice(-2), [["seek", 12.3], "play"]);
  await sound.change("background");
  now += 50_000;
  await sound.change("active");
  assert.equal(sound.events.filter(e => e === "play").length, 2);
  assert.equal(writes.length, 0);
  assert.ok(!ui.button(/Yes/));
  assert.match(ui.text(), /section is closed/i);
});

test("a seek completed after leaving the exam cannot restart audio", async () => {
  const { player, events } = media();
  const seek = Promise.withResolvers();
  player.seekTo = () => seek.promise;
  const dispose = timedPaper.followPaper(player, false, () => 5, 60, () => {});
  player.emit({ duration: 60, isLoaded: true, isBuffering: false });
  dispose();
  seek.resolve();
  await seek.promise;
  assert.deepEqual(events, ["pause", "remove"]);
});

test("a silent preflight times out and detaches its native listener", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { player } = media();
  const started = timedPaper.beginPlayback(player, new AbortController().signal);
  t.mock.timers.tick(15_001);
  player.emit({ playing: true, isLoaded: true, currentTime: 2, isBuffering: false });
  await assert.rejects(started, /could not start/i);
});

test("device clock skew cannot expire a live exam; resume seeks once to elapsed time and expiry locks even after a failed submit", async t => {
  let now = epoch + 86_400_000;
  t.mock.method(Date, "now", () => now);
  const sound = media();
  const writes = [];
  const ui = await attempt(t, sound, paper, writes);
  assert.equal(writes.length, 0);
  assert.ok(ui.button(/Yes/));
  assert.ok(!sound.events.includes("play"), "never play from zero while waiting for metadata");
  await act(async () => sound.player.emit({ isLoaded: true, duration: 60, isBuffering: false }));
  assert.deepEqual(sound.events.slice(-2), [["seek", 15], "play"]);
  now += 5_000;
  await act(async () => sound.player.emit({ playing: true, currentTime: 17 }));
  assert.equal(sound.events.filter(e => e[0] === "seek").length, 1);
  await sound.change("background");
  assert.ok(sound.events.includes("remove"));
  now += 10_000;
  await sound.change("active");
  assert.ok(sound.events.some(e => e[0] === "seek" && e[1] === 30));
  await sound.change("background");
  now += 70_000;
  await sound.change("active");
  assert.equal(writes.length, 1);
  assert.equal(writes[0].method, "POST");
  assert.equal(writes[0].body.baseRevision, 4);
  assert.ok(!ui.button(/Yes/));
  assert.ok(ui.button(/Retry submission/));
});
