import assert from "node:assert/strict";
import test from "node:test";
import { act, useLayoutEffect, useState, useSyncExternalStore } from "react";
import { screen } from "./study-screen-host.mjs";

for (const [reduced, press] of [[false,true], [true,true], [false,false], [true,false]]) {
  test(`HSK level cue is focus-bound and dismisses on ${press ? "press" : "completion"} (reduced=${reduced})`, async t => {
    let focused = true, hint, finishCycles, finishFade;
    const running = new Set();
    if (reduced) t.mock.timers.enable({ apis: ["setTimeout"] });
    const listeners = new Set();
    const subscribe = listener => { listeners.add(listener); return () => listeners.delete(listener); };
    const focus = value => act(() => {
      focused = value;
      listeners.forEach(listener => listener());
    });
    function View(props) {
      useLayoutEffect(() => {
        if (props.testID !== "hsk-level-tap-hint") return;
        hint = props;
        return () => { hint = undefined; };
      });
      return props.children;
    }
    const ui = await screen(t, "(tabs)/exams", async () => ({ categories: [] }), {
      "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({}) },
      "react-native": { AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
      "expo-video": { useVideoPlayer: () => ({ pause() {}, play() {} }), VideoView: () => null },
      "@react-navigation/native": { useIsFocused: () => useSyncExternalStore(subscribe, () => focused) },
      "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: () => null },
      "react-native-svg": { __esModule: true, default: () => null, Path: () => null },
      "react-native-reanimated": {
        __esModule: true, default: { View }, useReducedMotion: () => reduced,
        Easing: { bezierFn: () => x => x, bezier() {} },
        Keyframe: class { duration() { return this; } delay() { return this; } },
        useSharedValue: () => useState(() => ({
          set(value) { if (typeof value !== "number") running.add(this); },
        }))[0],
        useAnimatedStyle: () => ({}),
        runOnJS: fn => fn,
        withTiming: (target, options, done) => {
          if (target === 0) {
            assert.equal(options.duration, 200);
            finishFade = done;
          } else assert.equal(options.duration, 1750);
          return { target };
        },
        withRepeat: (animation, count, reverse, done) => {
          assert.equal(animation.target, 100);
          assert.equal(count, 3);
          assert.equal(reverse, false);
          finishCycles = done;
          return animation;
        },
        cancelAnimation: value => running.delete(value),
      },
    }, { "@/features/hsk/ExamIntro": "../src/features/hsk/ExamIntro.tsx" });
    assert.equal(hint.pointerEvents, "none");
    assert.equal(hint.accessibilityElementsHidden, true);
    assert.equal(hint.importantForAccessibility, "no-hide-descendants");
    assert.equal(Boolean(hint.children[0]), !reduced);
    assert.equal(running.size, reduced ? 0 : 1);
    await focus(false);
    assert.equal(running.size, 0);
    assert.equal(hint, undefined);
    await focus(true);
    assert.ok(hint);
    if (press) {
      await ui.press(/CHOOSE HSK LEVEL/);
      finishCycles?.(false);
      assert.equal(finishFade, undefined);
    } else if (reduced) {
      await act(() => t.mock.timers.tick(5449));
      assert.ok(hint);
      await act(() => t.mock.timers.tick(1));
    } else {
      assert.equal(finishFade, undefined);
      await act(() => finishCycles(true));
      assert.ok(hint);
      await act(() => finishFade(true));
    }
    assert.equal(hint, undefined);
    assert.equal(running.size, 0);
    await focus(false);
    await focus(true);
    assert.equal(hint, undefined);
    assert.ok(ui.button(/CHOOSE HSK LEVEL/));
  });
}
