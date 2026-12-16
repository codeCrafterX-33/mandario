import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import * as queryLibrary from "@tanstack/react-query";
import { PAPER_THEME } from "../src/theme/tokens.ts";
import { loadModule } from "./study-screen-host.mjs";

function renderRoot(t) {
  const root = createRoot({ nodeType: 1, tagName: "DIV", addEventListener() {}, ownerDocument: { addEventListener() {} } });
  t.after(() => act(() => root.unmount()));
  return component => act(async () => root.render(React.createElement(component)));
}

test("account changes remount screen drafts and query observers", async t => {
  const render = renderRoot(t);
  let userId = "first";
  let value;
  let edit;
  function Stack() {
    const [draft, setDraft] = React.useState("");
    const query = queryLibrary.useQuery({ queryKey: ["private"], queryFn: async () => userId });
    value = [draft, query.data]; edit = setDraft;
    return null;
  }
  Stack.Screen = () => null;
  const Wrapper = ({ children }) => children;
  const { default: Root } = loadModule("../app/_layout.tsx", {
    "@tanstack/react-query": queryLibrary,
    "expo-router": { Stack }, "expo-font": { useFonts: () => [true] },
    "expo-splash-screen": { preventAutoHideAsync: async () => {}, setOptions() {}, hide() {} },
    "@/theme/tokens": { PAPER_THEME },
    "react-native-gesture-handler": { GestureHandlerRootView: Wrapper },
    "react-native-safe-area-context": { SafeAreaProvider: Wrapper },
    ...Object.fromEntries(["instrument-serif", "jetbrains-mono", "archivo", "outfit"].map(font => ["@expo-google-fonts/" + font, {}])),
    "@/auth/AuthProvider": { AuthProvider: Wrapper, useMandarioAuth: () => ({ userId }) },
  });
  await render(Root);
  await act(async () => edit("private draft"));
  assert.deepEqual(value, ["private draft", "first"]);
  userId = "second";
  await render(Root);
  assert.deepEqual(value, ["", "second"]);
});

test("native media errors release playback, speak model text, and report unavailable personal recordings", async t => {
  const render = renderRoot(t);
  let status;
  let speech;
  let released = 0;
  let failures = 0;
  let finished = 0;
  const { useMandarioAudio } = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": { setAudioModeAsync: async () => {}, createAudioPlayer: () => ({
      addListener: (_name, cb) => { status = cb; return { remove() {} }; },
      remove: () => { released++; }, setPlaybackRate() {}, play() {}, pause() {},
    }) },
    "expo-speech": { speak: (value, handlers) => { speech = { value, handlers }; }, stop: async () => {} },
    "@/api/client": { assetUrl: path => path },
  });
  let audio;
  const Player = () => { audio = useMandarioAudio(); return null; };
  await render(Player);
  await act(async () => audio.play({ url: "/model", text: "你好", onFinished: () => { finished++; } }));
  await act(async () => status({ playbackState: "failed" }));
  assert.equal(released, 1);
  assert.equal(speech.value, "你好");
  await act(async () => speech.handlers.onDone());
  assert.equal(finished, 1);
  assert.equal(audio.isPlaying, false);
  await act(async () => audio.play({ url: "file:///take", text: "", onError: () => { failures++; } }));
  await act(async () => status({ playbackState: "failed" }));
  assert.equal(released, 2);
  assert.equal(failures, 1);
  assert.equal(audio.isPlaying, false);
});

test("lesson clips and speech wait for a playback mode that works in Silent Mode", async t => {
  const render = renderRoot(t);
  const events = [];
  let finishSetup;
  const { useMandarioAudio } = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": {
      setAudioModeAsync: mode => { events.push(["configure", mode]); return new Promise(resolve => { finishSetup = resolve; }); },
      createAudioPlayer: source => ({
        addListener: () => ({ remove() {} }), remove() {}, setPlaybackRate() {}, pause() {},
        play: () => events.push(["clip", source.uri]),
      }),
    },
    "expo-speech": { speak: text => { events.push(["speech", text]); }, stop: async () => {} },
    "@/api/client": { assetUrl: path => path },
  });
  let audio;
  await render(() => { audio = useMandarioAudio(); return null; });
  await act(async () => { audio.play({ url: "/lesson.mp3", text: "你好" }); });
  assert.equal(events[0][0], "configure");
  assert.equal(events[0][1].playsInSilentMode, true);
  assert.equal(events[0][1].allowsRecording, false);
  assert.equal(events[0][1].shouldPlayInBackground, false);
  assert.equal(events.length, 1);
  await act(async () => finishSetup());
  assert.deepEqual(events[1], ["clip", "/lesson.mp3"]);

  await act(async () => { audio.play({ text: "谢谢" }); });
  assert.equal(events.at(-1)[0], "configure");
  await act(async () => finishSetup());
  assert.deepEqual(events.at(-1), ["speech", "谢谢"]);

  await act(async () => { audio.play({ url: "/cancelled.mp3", text: "" }); audio.stop(); });
  await act(async () => finishSetup());
  assert.ok(!events.some(event => event[1] === "/cancelled.mp3"));
  assert.equal(audio.isPlaying, false);
});

test("native launch uses the web wordmark on paper and fits Android's circular icon mask", () => {
  const { expo } = JSON.parse(readFileSync(new URL("../app.json", import.meta.url)));
  const [, splash] = expo.plugins.find(plugin => plugin[0] === "expo-splash-screen");
  const logo = readFileSync(new URL("../" + splash.image, import.meta.url));
  assert.deepEqual(logo, readFileSync(new URL("../../public/images/mandario/mandario-logo.png", import.meta.url)));
  assert.equal(splash.backgroundColor, PAPER_THEME.bg);
  assert.equal(splash.resizeMode, "contain");
  // Expo centers the icon inside a 288 dp canvas. Keep all corners in the safe 192 dp circle.
  const width = splash.android?.imageWidth ?? splash.imageWidth;
  const aspect = logo.readUInt32BE(20) / logo.readUInt32BE(16);
  assert.ok(width > 0 && Math.hypot(width, width * aspect) <= 192);
});

for (const scenario of ["loaded", "failed", "stalled"]) {
  test(`startup hands off the splash on first layout when fonts have ${scenario}`, async t => {
    const render = renderRoot(t);
    const events = [];
    let layout, mounted = false, userId = null;
    const Wrapper = ({ children }) => children;
    function Stack() { mounted = true; return null; }
    Stack.Screen = () => null;
    const { default: Root } = loadModule("../app/_layout.tsx", {
      "@tanstack/react-query": queryLibrary,
      "expo-router": { Stack },
      "expo-font": { useFonts: () => [scenario === "loaded", scenario === "failed" ? new Error("offline") : null] },
      "expo-splash-screen": {
        preventAutoHideAsync: async () => { events.push("hold"); },
        setOptions(options) { assert.deepEqual(options, { duration: 0, fade: false }); },
        hide() { events.push("hide"); },
      },
      "@/theme/tokens": { PAPER_THEME },
      "react-native-gesture-handler": { GestureHandlerRootView: ({ children, onLayout, style }) => {
        assert.equal(style.backgroundColor, PAPER_THEME.bg);
        layout = onLayout;
        return children;
      } },
      "react-native-safe-area-context": { SafeAreaProvider: Wrapper },
      ...Object.fromEntries(["instrument-serif", "jetbrains-mono", "archivo", "outfit"].map(font => ["@expo-google-fonts/" + font, {}])),
      "@/auth/AuthProvider": { AuthProvider: Wrapper, useMandarioAuth: () => ({ userId }) },
    });
    assert.deepEqual(events, ["hold"]);
    t.mock.timers.enable({ apis: ["setTimeout"] });
    await render(Root);
    if (scenario === "stalled") {
      assert.equal(mounted, false);
      await act(async () => t.mock.timers.tick(4000));
    }
    assert.equal(mounted, true);
    assert.deepEqual(events, ["hold"]);
    layout();
    assert.deepEqual(events, ["hold", "hide"]);
    userId = "learner";
    await render(Root);
    layout();
    assert.deepEqual(events, ["hold", "hide"]);
  });
}

test("a lesson playback is counted on actual start, once even when it falls back to speech", async t => {
  const render = renderRoot(t);
  let status;
  let speech;
  const { useMandarioAudio } = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": { setAudioModeAsync: async () => {}, createAudioPlayer: () => ({
      addListener: (_name, handler) => { status = handler; return { remove() {} }; },
      remove() {}, setPlaybackRate() {}, play() {}, pause() {},
    }) },
    "expo-speech": { speak: (_text, handlers) => { speech = handlers; }, stop: async () => {} },
    "@/api/client": { assetUrl: path => path },
  });
  let audio;
  let started = 0;
  await render(() => { audio = useMandarioAudio(); return null; });
  await act(async () => audio.play({ url: "/lesson.mp3", text: "你好", onStarted: () => { started++; } }));
  assert.equal(started, 0);
  await act(async () => {
    status({ playing: true });
    status({ playing: true });
  });
  assert.equal(started, 1);
  await act(async () => status({ playbackState: "failed" }));
  await act(async () => speech.onStart());
  assert.equal(started, 1);
  await act(async () => speech.onDone());
});

async function playbackHarness(t) {
  const render = renderRoot(t);
  const events = [], clips = [], speeches = [], stops = [], owners = [];
  const { useMandarioAudio, stopMandarioAudio } = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": {
      setAudioModeAsync: async () => {},
      createAudioPlayer: ({ uri }) => {
        const player = {
          addListener(_name, listener) { player.notify = listener; return { remove() {} }; },
          setPlaybackRate() {},
          play() { events.push("play " + uri); },
          pause() { events.push("pause " + uri); },
          // Like the installed native module, unregistering alone does not pause.
          remove() { events.push("remove " + uri); },
        };
        clips.push(player);
        return player;
      },
    },
    "expo-speech": {
      speak(text, handlers) { speeches.push(handlers); events.push("speak " + text); },
      stop() {
        const stop = Promise.withResolvers();
        stops.push(stop);
        return stop.promise;
      },
    },
    "@/api/client": { assetUrl: path => path },
  });
  await render(() => { owners[0] = useMandarioAudio(); owners[1] = useMandarioAudio(); return null; });
  return { owners, events, clips, speeches, stops, stopMandarioAudio, unmount: () => render(() => null) };
}

test("preparation is public-only, cancels on blur or unmount and retries failed buffers on tap", async t => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const { owners, events, clips, unmount } = await playbackHarness(t);
  const url = "https://res.cloudinary.com/test/video/upload/v1/mandario/course-audio/hsk-1/word.mp3";
  for (const uri of ["file:///take.mp3", "/api/exam-media/audio", url + "?signed=1", url.replace("course-audio", "listening")]) {
    owners[0].prepare(uri);
    t.mock.timers.tick(500);
  }
  const blur = owners[0].prepare(url);
  blur();
  t.mock.timers.tick(500);
  assert.equal(clips.length, 0);
  owners[0].prepare(url);
  t.mock.timers.tick(500);
  assert.equal(clips.length, 1);
  assert.equal(owners[0].isPlaying, false);
  clips[0].currentStatus = { playbackState: "failed" };
  let starts = 0;
  await act(async () => owners[0].play({ url, text: "一", onStarted: () => starts++ }));
  assert.equal(clips.length, 2);
  assert.deepEqual(events, ["remove " + url, "play " + url]);
  assert.equal(starts, 0);
  await act(async () => clips[1].notify({ playing: true }));
  assert.equal(starts, 1);
  owners[1].prepare(url);
  t.mock.timers.tick(500);
  assert.equal(clips.length, 3);
  await unmount();
  assert.deepEqual(events.slice(2), ["pause " + url, "remove " + url, "remove " + url]);
});

test("replacing a buffering clip pauses it before unregistering, across controls and on unmount", async t => {
  const { owners, events, clips, unmount } = await playbackHarness(t);
  await act(async () => owners[0].play({ url: "/first", text: "我", onFinished: () => assert.fail("stale completion") }));
  await act(async () => owners[1].play({ url: "/second", text: "他" }));
  await act(async () => {
    clips[0].notify({ didJustFinish: true });
    clips[0].notify({ playbackState: "failed" });
    owners[0].stop();
  });
  assert.deepEqual(events, ["play /first", "pause /first", "remove /first", "play /second"]);
  assert.equal(owners[1].isPlaying, true);
  await act(async () => clips[1].notify({ didJustFinish: true }));
  assert.equal(owners[1].isPlaying, false);
  assert.deepEqual(events.slice(4), ["remove /second"], "natural completion needs no extra pause");
  await act(async () => owners[1].play({ url: "/second", text: "他" }));
  await unmount();
  assert.deepEqual(events.slice(-3), ["play /second", "pause /second", "remove /second"]);
});

test("fallback stops the native clip; only the latest replay can start after delayed speech cancellation", async t => {
  const { owners, events, clips, speeches, stops } = await playbackHarness(t);
  await act(async () => owners[0].play({ url: "/first", text: "我", onFinished: () => assert.fail("superseded speech") }));
  await act(async () => clips[0].notify({ playbackState: "failed" }));
  assert.deepEqual(events, ["play /first", "pause /first", "remove /first", "speak 我"]);
  await act(async () => {
    void owners[1].play({ text: "不" });
    void owners[0].play({ url: "/new", text: "他" });
    owners[1].stop();
  });
  assert.equal(stops.length, 1);
  assert.equal(events.length, 4);
  await act(async () => stops[0].resolve());
  await act(async () => { speeches[0].onDone(); speeches[0].onStopped(); });
  assert.deepEqual(events.slice(4), ["play /new"]);
  assert.equal(owners[0].isPlaying, true);
});

test("speech stops also gate fresh speech, and cancelling a pending replay cannot leave a queued utterance", async t => {
  const { owners, events, stops, speeches, stopMandarioAudio } = await playbackHarness(t);
  await act(async () => owners[0].play({ text: "我" }));
  await act(async () => {
    stopMandarioAudio();
    void owners[1].play({ text: "他" });
    owners[1].stop();
    stops[0].resolve();
  });
  assert.deepEqual(events, ["speak 我"]);
  await act(async () => owners[0].play({ text: "我" }));
  await act(async () => { void owners[1].play({ text: "她" }); });
  assert.equal(speeches.length, 2);
  await act(async () => stops[1].resolve());
  assert.deepEqual(events, ["speak 我", "speak 我", "speak 她"]);
  await act(async () => { speeches[1].onStopped(); speeches[2].onDone(); });
  assert.equal(owners[1].isPlaying, false);
  assert.equal(stops.length, 2, "finished speech must not issue another global stop");
});

test("if stopping speech fails, a replacement fails safely and a later retry still works", async t => {
  const { owners, events, stops } = await playbackHarness(t);
  let failures = 0;
  await act(async () => owners[0].play({ text: "我" }));
  await act(async () => {
    void owners[0].play({ url: "/next", text: "他", onError: () => { failures++; } });
    stops[0].reject(new Error("stop failed"));
  });
  assert.equal(failures, 1);
  assert.equal(owners[0].isPlaying, false);
  assert.deepEqual(events, ["speak 我"]);
  await act(async () => stops[1].resolve());
  await act(async () => owners[0].play({ url: "/next", text: "他" }));
  assert.deepEqual(events, ["speak 我", "play /next"]);
});

test("word playback uses a hosted reading, preserves explicit clips and falls back for unknown text", async t => {
  const render = renderRoot(t);
  const events = [];
  const { useMandarioAudio } = loadModule("../src/audio/useMandarioAudio.ts", {
    "expo-audio": {
      setAudioModeAsync: async () => {},
      createAudioPlayer: source => ({
        addListener: () => ({ remove() {} }), remove() {}, setPlaybackRate() {}, pause() {},
        play: () => events.push(source.uri),
      }),
    },
    "expo-speech": { speak: text => events.push(text), stop: async () => {} },
    "@/api/client": { assetUrl: path => path },
  });
  let audio;
  await render(() => { audio = useMandarioAudio("words"); return null; });
  for (const input of [{ text: "你好" }, { text: "你好", url: "/explicit.mp3" }, { text: "未收录的例句。" }]) {
    await act(async () => { await audio.play(input); });
  }
  const vocabularyUrl = new URL(events[0], "https://mandario.test");
  assert.equal(vocabularyUrl.pathname, "/api/audio/vocabulary");
  assert.match(vocabularyUrl.searchParams.get("key"), /^vocabulary\/[a-f0-9]{64}\.mp3$/);
  assert.deepEqual(events.slice(1), ["/explicit.mp3", "未收录的例句。"]);
});
