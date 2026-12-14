import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import { screen } from "./study-screen-host.mjs";

async function open(t, reduced = false) {
  globalThis.__DEV__ = false;
  const routes = [], animations = [], styles = [];
  let modal, progress, drawer;
  const ui = await screen(t, "(tabs)/profile", async () => ({}), {
    "expo-router": { useRouter: () => ({ push: path => routes.push(path) }), usePathname: () => "/profile" },
    "lucide-react-native": new Proxy({}, { get: () => () => null }),
    "react-native": {
      Modal: props => { modal = props; return props.children; },
    },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: props => {
        if (props.testID === "study-menu-drawer") drawer = props;
        return props.children;
      } },
      useReducedMotion: () => reduced,
      useSharedValue: value => (progress = React.useRef({ value }).current),
      useAnimatedStyle: read => { styles.push(read); return read(); },
      runOnJS: fn => fn, Easing: { bezier: () => null },
      withTiming: (to, options, finish) => {
        animations.push({ to, duration: options.duration, finish });
        return progress.value; // advance explicitly to inspect intermediate frames
      },
    },
  }, { "@/components/StudyMenu": "../src/components/StudyMenu.tsx" });
  await ui.press(/^Open menu$/);
  return { ...ui, routes, animations, modal, drawer, progress, styles };
}

test("close reverses the partial drawer and dimmer together; only first navigation runs after exit", async t => {
  const ui = await open(t);
  await act(async () => ui.modal.onShow());
  assert.equal(ui.progress.value, 0);
  ui.progress.value = 0.5;
  assert.equal(ui.styles[0]().opacity, 0.5);
  assert.equal(ui.styles[1]().transform[0].translateX, 390 * 0.83 / 2);
  await ui.press(/^Lesson Revision$/);
  await ui.press(/^Quizzes$/);
  await act(async () => ui.modal.onRequestClose());
  assert.deepEqual(ui.animations.map(a => [a.to, a.duration]), [[1, 230], [0, 190]]);
  assert.deepEqual(ui.routes, []);
  assert.ok(ui.button(/^Close menu$/));
  const exit = ui.animations[1];
  await act(async () => { exit.finish(true); exit.finish(true); });
  assert.ok(!ui.button(/^Close menu$/));
  assert.deepEqual(ui.routes, ["/learn/revision"]);
});

for (const [name, trigger] of [
  ["close button", ui => ui.button(/^Close menu$/).onPress()],
  ["backdrop", ui => ui.all("button").find(v => v.testID === "study-menu-backdrop").onPress()],
  ["hardware Back", ui => ui.modal.onRequestClose()],
  ["VoiceOver escape", ui => ui.drawer.onAccessibilityEscape()],
  ["current page", ui => ui.button(/^Profile$/).onPress()],
]) {
  test(name + " waits for exit and dismisses without navigating", async t => {
    const ui = await open(t);
    await act(async () => ui.modal.onShow());
    ui.progress.value = 1;
    await act(async () => trigger(ui));
    assert.ok(ui.button(/^Close menu$/));
    assert.equal(ui.animations.at(-1).to, 0);
    await act(async () => ui.animations.at(-1).finish(true));
    assert.ok(!ui.button(/^Close menu$/));
    assert.deepEqual(ui.routes, []);
  });
}

test("Reduce Motion opens and navigates immediately without starting an animation", async t => {
  const ui = await open(t, true);
  await act(async () => ui.modal.onShow());
  assert.equal(ui.progress.value, 1);
  await ui.press(/^Listening Lab$/);
  assert.deepEqual(ui.animations, []);
  assert.deepEqual(ui.routes, ["/learn/hsk/listening"]);
  assert.ok(!ui.button(/^Close menu$/));
});
