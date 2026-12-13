import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { loadModule } from "./study-screen-host.mjs";
import * as tokens from "../src/theme/tokens.ts";

async function renderStrip(t, { reverse = false, reduced = false } = {}) {
  const buttons = new Set(), measured = new Set(), routes = [];
  let tick, playing = false, readStyle;
  const container = props => {
    React.useLayoutEffect(() => {
      if (props.onLayout) measured.add(props);
      return () => { measured.delete(props); };
    });
    return props.children;
  };
  const blank = () => null;
  const { LithoMarquee } = loadModule("../src/features/home/LithoMarquee.tsx", {
    "react-native": {
      View: container, Text: blank, ScrollView: container, StyleSheet: {create: v => v},
      Pressable(props) {
        React.useLayoutEffect(() => { buttons.add(props); return () => { buttons.delete(props); }; });
        return props.children;
      },
      AppState: {currentState:"active", addEventListener:()=>({remove(){}})},
    },
    "react-native-reanimated": {
      __esModule: true, default: {View: container}, useReducedMotion: () => reduced,
      useSharedValue: value => React.useRef({value}).current,
      useAnimatedStyle: callback => { readStyle = callback; return {}; },
      useFrameCallback: fn => {
        tick = fn;
        return React.useMemo(() => ({ setActive: v => { playing = v; } }), []);
      },
      Easing: {linear: v => v}, withRepeat: v => v, withTiming: v => v,
    },
    "@react-navigation/native": {useIsFocused: () => true},
    "@/theme/tokens": tokens,
    "./LithoWord": {LithoWord: blank},
  });
  const root = createRoot({nodeType: 1, tagName: "DIV", addEventListener(){}, ownerDocument:{addEventListener(){}}});
  t.after(async () => act(() => root.unmount()));
  const items = ["HSK 1", "HSK 2", "HSK 3", "HSK 4"].map((label, i) => ({ label, href: "/level"+i, role: "Words" }));
  await act(async () => root.render(React.createElement(LithoMarquee, {
    items, reverse, durationMs: 32000, onPressItem: href => routes.push(href),
  })));
  const measure = async width => {
    const viewport = [...measured].find(node => !node.testID);
    await act(async () => viewport.onLayout({nativeEvent:{layout:{width:390}}}));
    const row = [...measured].find(node => node.testID === "litho-cycle");
    assert.ok(row, "one complete cycle is measured");
    await act(async () => row.onLayout({nativeEvent:{layout:{width}}}));
  };
  const advance = (ms) => {
    for (let i=0; i<ms && playing; i+=40) tick({timeSincePreviousFrame:40});
    return readStyle().transform[0].translateX;
  };
  return { measure, advance, buttons, routes, playing: () => playing };
}

test("strip loops exactly one measured set, keeps only one accessible copy and adapts to relayout", async t => {
  const strip = await renderStrip(t);
  await strip.measure(1545);
  assert.equal(strip.playing(), true);
  assert.equal(strip.buttons.size, 8); // repeated once, tap targets work on both copies
  assert.equal([...strip.buttons].filter(b => b.accessible !== false).length, 4);
  assert.ok(Math.abs(strip.advance(16000) + 772.5) < 0.01);
  await strip.measure(1300);
  assert.ok(Math.abs(strip.advance(0) + 650) < 0.01);
  assert.ok(Math.abs(strip.advance(16000)) < 0.01);
  [...strip.buttons].find(b => b.accessibilityLabel?.startsWith("HSK 4")).onPress();
  assert.deepEqual(strip.routes, ["/level3"]);
});

test("reverse strip moves toward the right; Reduce Motion leaves one manually reachable set", async t => {
  const reverse = await renderStrip(t, {reverse: true});
  await reverse.measure(1150);
  assert.ok(reverse.advance(4000) < reverse.advance(4000));
  const reduced = await renderStrip(t, {reduced: true});
  assert.equal(reduced.playing(), false);
  assert.equal(reduced.buttons.size, 4);
});
