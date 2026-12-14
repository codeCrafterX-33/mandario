import { test } from "node:test";
import assert from "node:assert/strict";
import React, { act, useEffect } from "react";
import { createRoot } from "react-dom/client";
import { loadModule } from "./study-screen-host.mjs";
import * as theme from "../src/theme/tokens.ts";

async function mount(t, { permission, stopping, enabling, preparing } = {}) {
  const events = [];
  let released = false, recording = false, background, press;
  function native(name) {
    events.push(released ? "released:" + name : name);
    if (released) throw new Error("NativeSharedObjectNotFoundException");
  }
  const recorder = {
    get isRecording() { native("isRecording"); return recording; },
    get uri() { native("uri"); return "file:///take.m4a"; },
    async prepareToRecordAsync() { native("prepare"); await preparing; },
    record() { native("record"); recording = true; },
    async stop() { native("stop"); recording = false; await stopping; },
  };
  const audio = { stop() {}, play() {} };
  const { LocalRecorder } = loadModule("../src/features/listening/LocalRecorder.tsx", {
    "react-native": {
      AppState: { addEventListener(_, handler) { background = () => handler("background"); return { remove() {} }; } },
      View: props => props.children, Text: () => null, StyleSheet: { create: styles => styles },
      Pressable: props => {
        if (/^(Record|Stop)/.test(props.children.props.children)) press = props.onPress;
        return null;
      },
    },
    "expo-audio": {
      RecordingPresets: { HIGH_QUALITY: {} },
      requestRecordingPermissionsAsync: async () => permission ?? { granted: true },
      setAudioModeAsync: async ({ allowsRecording }) => {
        events.push("mode:" + allowsRecording);
        if (allowsRecording) await enabling;
      },
      useAudioRecorder() {
        // Expo registers this cleanup before LocalRecorder's effect.
        useEffect(() => () => {
          released = true;
          events.push(recording ? "release-active" : "release");
          recording = false;
        }, []);
        return recorder;
      },
      useAudioRecorderState: () => ({ isRecording: recording, durationMillis: 0 }),
    },
    "expo-file-system": { deleteAsync: async uri => events.push("discard:" + uri) },
    "@/audio/useMandarioAudio": { useMandarioAudio: () => audio, stopMandarioAudio() {} },
    "@/theme/tokens": theme,
  });
  const root = createRoot({ nodeType: 1, tagName: "DIV", addEventListener() {}, ownerDocument: { addEventListener() {} } });
  await act(async () => root.render(React.createElement(LocalRecorder, {
    modelText: "你好", onRecordingChange: () => {}, onRecorded: () => events.push("saved"),
  })));
  const close = () => act(async () => root.unmount());
  t.after(async () => {
    if (!released) await close();
    assert.deepEqual(events.filter(event => event.startsWith("released:")), []);
  });
  return { events, close, tap: () => act(async () => press()), background: () => act(async () => background()) };
}

test("leaving Speaking Studio idle never reads an already released native recorder", async t => {
  const ui = await mount(t);
  await ui.close();
  assert.deepEqual(ui.events, ["release"]);
});

test("leaving mid-take lets Expo stop the recorder before deleting its temporary file", async t => {
  const ui = await mount(t);
  await ui.tap();
  await ui.close();
  assert.deepEqual(ui.events.slice(-3), ["release-active", "mode:false", "discard:file:///take.m4a"]);
  assert.ok(!ui.events.includes("saved"));
});

test("a late stop after closing the screen cannot access the recorder or save a stale take", async t => {
  const stopping = Promise.withResolvers();
  const ui = await mount(t, { stopping: stopping.promise });
  await ui.tap();
  await ui.tap();
  await ui.background();
  await ui.close();
  await act(async () => stopping.resolve());
  assert.equal(ui.events.filter(e => e === "stop").length, 1);
  assert.equal(ui.events.filter(e => e === "mode:false").length, 1);
  assert.equal(ui.events.filter(e => e.startsWith("discard:")).length, 1);
  assert.ok(!ui.events.includes("saved"));
});

test("backgrounding saves once; a reused iOS recording URI remains live until exit", async t => {
  const ui = await mount(t);
  await ui.tap();
  await ui.background();
  await ui.background();
  await ui.tap();
  await ui.tap();
  assert.equal(ui.events.filter(e => e === "saved").length, 2);
  assert.equal(ui.events.filter(e => e === "stop").length, 2);
  assert.ok(!ui.events.some(e => e.startsWith("discard:")));
  await ui.close();
  assert.equal(ui.events.filter(e => e.startsWith("discard:")).length, 1);
});

for (const stage of ["permission", "enabling", "preparing"]) {
  test("closing while awaiting " + stage + " cannot start a stale recording", async t => {
    const pending = Promise.withResolvers();
    const ui = await mount(t, { [stage]: pending.promise });
    await ui.tap();
    await ui.close();
    await act(async () => pending.resolve({ granted: true }));
    assert.ok(!ui.events.includes("record"));
    assert.equal(ui.events.filter(e => e === "mode:false").length, stage === "permission" ? 0 : 1);
  });
}
