import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React, { act } from "react";
import { loadModule, screen } from "./study-screen-host.mjs";
import * as tokens from "../src/theme/tokens.ts";
import { createRoot } from "react-dom/client";

const poses = ["tip", "clap-1", "clap-2", "clap-3", "clap-4", "strict"];
const assets = Object.fromEntries(poses.map((pose, i) => [`../../assets/mascot/laoshi-${pose}.webp`, i + 1]));
const components = {
  "./LaoshiMascot": "../src/components/LaoshiMascot.tsx",
  "./LaoshiSpeechBubble": "../src/components/LaoshiSpeechBubble.tsx",
  "@/components/LaoshiMessage": "../src/components/LaoshiMessage.tsx",
};

function mount(t, reduced = false) {
  const events = [];
  const appListeners = new Set();
  const focusListeners = new Set();
  let focus = true;
  const subscribe = listener => {
    focusListeners.add(listener);
    return () => focusListeners.delete(listener);
  };
  const timing = (_, config) => ({
    ...config,
    start: () => events.push(["once", config]),
    stop: () => events.push(["stop"]),
  });
  class Value {
    setValue() {}
    interpolate() { return 0; }
  }
  const items = [1, 2].map(i => ({
    slug: "lesson-" + i, lessonTitle: "A first lesson", prompt: "Pick one", sentence: "你好",
    choices: [{ text: "Right", correct: true }, { text: "Wrong", correct: false }],
  }));
  return screen(t, "learn/placement", async () => ({ threshold: 2, stages: [{ trackId: "hsk-1", items }] }), {
    ...assets,
    "react-native": {
      Animated: {
        View: ({ children }) => children,
        Value, timing, sequence: configs => configs,
        loop: configs => ({
          start: () => events.push(["start", configs]),
          stop: () => events.push(["stop"]),
        }),
      },
      AppState: {
        currentState: "active",
        addEventListener: (_, listener) => {
          appListeners.add(listener);
          return { remove: () => appListeners.delete(listener) };
        },
      },
      Easing: { ease: t => t, inOut: fn => fn, linear: t => t, bezier: () => t => t },
    },
    "react-native-reanimated": { useReducedMotion: () => reduced },
    "@react-navigation/native": { useIsFocused: () => React.useSyncExternalStore(subscribe, () => focus) },
    "expo-router": { useRouter: () => ({ replace() {} }) },
  }, components).then(ui => ({
    ...ui, events,
    setAppState: state => act(async () => { for (const fn of appListeners) fn(state); }),
    setFocused: state => act(async () => { focus = state; for (const fn of focusListeners) fn(); }),
    pose: () => ui.all("image").find(({ style }) => !Array.isArray(style) || style[1].opacity === 1)?.source,
  }));
}

async function finish(ui) {
  for (let i = 0; i < 2; ++i) {
    await ui.press(/^Wrong$/);
    await ui.press(/check and continue/i);
  }
}

test("placement Logan nudges, claps through the web poses and pauses away from the screen", async t => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const ui = await mount(t);
  assert.equal(ui.pose(), 1);
  assert.ok(ui.events.some(([type, config]) => type === "once" && config.duration === 450), "pop-in");
  assert.equal(ui.events.at(-1)[0], "start");
  assert.equal(ui.events.at(-1)[1][0].duration, 800);
  assert.equal(ui.events.at(-1)[1][0].useNativeDriver, true);
  await ui.setAppState("background");
  assert.deepEqual(ui.events.at(-1), ["stop"]);
  await ui.setAppState("active");
  assert.equal(ui.events.at(-1)[0], "start");

  await finish(ui);
  assert.equal(ui.events.at(-1)[1][0].duration, 480);
  const frames = [ui.pose()];
  for (let i = 0; i < 6; ++i) {
    await act(async () => t.mock.timers.tick(240));
    frames.push(ui.pose());
  }
  assert.deepEqual(frames, [2, 3, 4, 3, 2, 5, 2]);

  await ui.setFocused(false);
  assert.deepEqual(ui.events.at(-1), ["stop"]);
  await act(async () => t.mock.timers.tick(960));
  assert.equal(ui.pose(), 3, "blur keeps the still clap pose");
  await ui.setFocused(true);
  assert.equal(ui.events.at(-1)[0], "start");
  assert.equal(ui.pose(), 2, "refocus restarts the clap");
});

test("placement Logan stays still with Reduce Motion enabled", async t => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  const ui = await mount(t, true);
  assert.equal(ui.pose(), 1);
  await finish(ui);
  const pose = ui.pose();
  assert.equal(pose, 3);
  await act(async () => t.mock.timers.tick(1200));
  assert.equal(ui.pose(), pose);
  assert.deepEqual(ui.events, []);
});

test("the app bundles the same mascot frames as web for offline playback", () => {
  for (const pose of poses) {
    const file = `laoshi-${pose}.webp`;
    const local = readFileSync(new URL(`../assets/mascot/${file}`, import.meta.url));
    assert.deepEqual(local, readFileSync(new URL(`../../public/images/mascot/${file}`, import.meta.url)));
  }
});

test("legacy Logan messages use the dashboard bubble for strict alerts, celebrations and tips", async t => {
  const timings = [], poses = [], views = [];
  const element = ({children}) => children;
  const animated = () => ({ start() {}, stop() {} });
  const modules = {
    ...assets,
    "@/theme/tokens": tokens,
    "expo-image": { Image: ({source}) => { poses.push(source); return null; } },
    "react-native-reanimated": { useReducedMotion: () => false },
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native": {
      View: props => { views.push(props); return props.children; },
      Text: () => null, useWindowDimensions: () => ({width: 390, fontScale: 1}),
      StyleSheet: {create: s => s}, AppState: {
        currentState: "active", addEventListener: () => ({ remove() {} }),
      },
      Easing: { linear: t => t, ease: t => t, inOut: fn => fn, bezier: () => t => t },
      Animated: {
        View: element, Value: class {setValue() {} interpolate() { return 0; }},
        timing(_, config) { timings.push(config.duration); return animated(); },
        sequence: animated, loop: animated,
      },
    },
  };
  for (const [name, path] of Object.entries(components)) modules[name] = loadModule(path, modules);
  const { LaoshiMessage } = modules["@/components/LaoshiMessage"];
  assert.equal(LaoshiMessage, modules["./LaoshiSpeechBubble"].LaoshiSpeechBubble);
  const root = createRoot({nodeType:1, tagName:"DIV", addEventListener(){}, ownerDocument:{addEventListener(){}}});
  t.after(() => act(async () => root.unmount()));
  async function show(message, feedback, role) {
    views.length = 0;
    await act(async () => root.render(React.createElement(LaoshiMessage, {message, ...feedback})));
    const spoken = views.filter(view => view.accessible);
    assert.equal(spoken.length, 1);
    assert.equal(spoken[0].accessibilityLabel, "Logan Laoshi: " + message);
    assert.equal(spoken[0].accessibilityRole, role);
    const styles = views.flatMap(view => view.style);
    assert.ok(styles.some(style => style?.backgroundColor === "#f0f5eb" && style.borderRadius === 16));
    assert.ok(styles.some(style => style?.backgroundColor === "#f0f5eb" && style.left < 0));
  }
  await show("Try again.", {mood:"strict", celebrate:true}, "alert");
  assert.equal(poses.at(-1), 6);
  assert.ok(timings.includes(550));
  await show("Well done!", {celebrate:true}, "text");
  assert.deepEqual(poses.slice(-4), [2,3,4,5]);
  assert.ok(timings.includes(1800));
  await show("One more tip.", {}, "text");
  assert.equal(poses.at(-1), 1);
});
