import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import glyphs from "../src/features/home/glyphPoints.json" with { type: "json" };
import * as motion from "../src/features/home/lithoMotion.ts";
import * as resume from "../src/features/learn/lessonResume.ts";
import * as paths from "../src/auth/nativeReturnPath.ts";
import { screen } from "./study-screen-host.mjs";

// Drive Home's actual scroll, frame and SVG callbacks. No native runtime or network.
async function home(t, { signedIn = false, reduced = false, contentHeight = 1460, progress } = {}) {
  const layers = new Set(), reactions = new Set(), routes = [], jumps = [], strips = new Set(), reveals = [];
  let scroll, frame, running = false, timestamp = 0;
  const empty = () => null;
  const group = ({ children }) => children;
  const ui = await screen(t, "(tabs)/index", async () => progress ?? (signedIn ? {
    authenticated: true, stats: { completedLessons: 2, masteredWords: 3, dueWords: 2 },
    courseAction: { title: "My lesson", href: "/learn/start?activity=audio" },
  } : { authenticated: false }), {
    "@/auth/AuthProvider": { useMandarioAuth: () => ({
      isSignedIn: signedIn, isPreviewMode: !signedIn, getToken: async () => null,
      firstName: "Jane", userId: signedIn ? "learner" : null,
    }) },
    "@/components/LithoGrainBackdrop": { LithoGrainBackdrop: empty },
    "./LithoMarquee": { LithoMarquee: props => {
      React.useLayoutEffect(() => {
        strips.add(props);
        return () => { strips.delete(props); };
      }, [props]);
      return null;
    } },
    "@/features/home/PracticeWeek": { PracticeWeek: empty },
    "@/features/learn/lessonResume": resume, "@/auth/nativeReturnPath": paths,
    "@/features/home/lithoMotion": motion, "./lithoMotion": motion, "./glyphPoints.json": glyphs,
    "expo-router": { useRouter: () => ({ push: route => routes.push(route) }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 50 }) },
    "@react-navigation/native": { useIsFocused: () => true, useFocusEffect() {} },
    "lucide-react-native": new Proxy({}, { get: () => empty }),
    "react-native": { AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
    "react-native-svg": {
      __esModule: true, default: group, Text: empty,
      Path({ animatedProps }) {
        React.useLayoutEffect(() => {
          layers.add(animatedProps);
          return () => { layers.delete(animatedProps); };
        }, [animatedProps]);
        return null;
      },
    },
    "react-native-reanimated": {
      __esModule: true,
      default: { View: group, ScrollView: props => {
        scroll = props;
        React.useImperativeHandle(props.ref, () => ({scrollTo: options => jumps.push(options)}));
        return props.children;
      },
        createAnimatedComponent: component => component },
      useSharedValue: value => React.useRef({ value }).current,
      useAnimatedScrollHandler: fn => fn, useAnimatedProps: fn => fn,
      Easing: {linear: n => n},
      useAnimatedStyle: fn => fn(),
      useAnimatedReaction: (read, react) => {
        React.useLayoutEffect(() => {
          const update = () => react(read());
          reactions.add(update);
          return () => { reactions.delete(update); };
        });
      },
      withTiming: (n, opts) => { reveals.push(opts.duration); return n; },
      useDerivedValue: fn => ({ get value() { return fn(); } }),
      useReducedMotion: () => reduced,
      useFrameCallback(fn, active) {
        frame = fn;
        return React.useMemo(() => {
          running = active;
          return { setActive: value => { running = value; } };
        }, []);
      },
    },
    "./lithoNativeDocument.generated": { LITHO_NATIVE_HTML: "<!doctype html>" },
  }, {
    "./LithoParticleGlyph": "../src/features/home/LithoParticleGlyph.tsx",
    "./LithoWord": "../src/features/home/LithoWord.tsx",
    "@/features/home/LithoLanding": "../src/features/home/LithoLanding.tsx",
    "@/features/home/LithoHomeBackdrop": "../src/features/home/LithoHomeBackdrop.tsx",
  });
  await act(async () => {
    scroll.onLayout({ nativeEvent: { layout: { width: 390, height: 820 } } });
    scroll.onContentSizeChange(390, contentHeight);
  });
  function settle(y) {
    scroll.onScroll({ contentOffset: { y } });
    for (const update of reactions) update();
    for (let i = 0; i < 55 && running; ++i) frame({ timestamp: timestamp += 40 });
    return [...layers].map(read => read().d);
  }
  return { ...ui, settle, routes, jumps, strips, reveals };
}

// Reassemble the interleaved glyph layers, excluding the sparse background dust.
function cloud(frame) {
  const layers = frame.map(d => Array.from(d.matchAll(/M([-.\d]+) ([-.\d]+)/g),
    ([, x, y]) => [Number(x), Number(y)])).filter(points => points.length > 100);
  const points = layers[0].flatMap((_, i) => layers.map(layer => layer[i]));
  assert.equal(points.length, glyphs[0].length / 2);
  return points;
}

function centered(values) {
  const mean = values.reduce((sum, n) => sum + n, 0) / values.length;
  return values.map(n => n - mean);
}
const dot = (a, b) => a.reduce((sum, n, i) => sum + n * b[i], 0);

function assertGlyph(points, index) {
  // Compare each rendered axis to the font samples independently of zoom,
  // translation and slight idle drift. Font coordinates are Y-up, SVG is Y-down.
  for (const axis of [0, 1]) {
    const rendered = centered(points.map(p => p[axis]));
    const source = centered(points.map((_, i) => glyphs[index][2 * i + axis]));
    const correlation = dot(rendered, source) / Math.sqrt(dot(rendered, rendered) * dot(source, source));
    assert.ok((axis ? -1 : 1) * correlation > 0.95, `Expected upright ${"汉学通"[index]}, axis ${axis}: ${correlation}`);
  }
}

function spread(points) {
  const x = centered(points.map(p => p[0])), y = centered(points.map(p => p[1]));
  return Math.sqrt((dot(x, x) + dot(y, y)) / points.length);
}

test("Home keeps the landing and plan controls while only the progress summary loads", async t => {
  const request = Promise.withResolvers();
  const ui = await home(t, { signedIn: true, progress: request.promise });
  assert.deepEqual(ui.busyLabels(), ["Loading your progress"]);
  assert.ok(ui.button(/My plan/i));
  assert.match(ui.text(), /Welcome back, Jane/);
  await act(async () => request.resolve({ authenticated: true, stats: { completedLessons: 2, masteredWords: 3 } }));
  assert.deepEqual(ui.busyLabels(), []);
  assert.ok(ui.button(/VIEW PROGRESS/));
});

test("guest Home bursts between upright 汉, 学 and 通 over the reachable scroll distance", async t => {
  const ui = await home(t);
  const first = cloud(ui.settle(0));
  assertGlyph(first, 0);
  assert.ok(spread(cloud(ui.settle(160))) > spread(first) * 2, "first burst expands");
  const second = cloud(ui.settle(320));
  assertGlyph(second, 1);
  assert.ok(spread(cloud(ui.settle(480))) > spread(second) * 2, "second burst expands");
  assertGlyph(cloud(ui.settle(640)), 2);
  assertGlyph(cloud(ui.settle(0)), 0);
  await ui.press(/Begin Lesson 1/);
  assert.deepEqual(ui.routes, ["/(tabs)/learn"]);
});

test("curriculum rises once at 65% of the viewport, with no timing scheduled in Reduce Motion", async t => {
  for (const reduced of [false, true]) {
    const ui = await home(t, {contentHeight:4100, reduced});
    const views = ui.all("view").filter(v => v.onLayout && !v.testID);
    const section = views.find(v => Array.isArray(v.style) && v.style[0].paddingVertical === 96);
    const group = views.find(v => v.style?.gap === 10 && v.style.paddingHorizontal === 16);
    section.onLayout({ nativeEvent:{layout:{y:820}} });
    group.onLayout({ nativeEvent:{layout:{y:400}} });
    ui.settle(680);
    assert.deepEqual(ui.reveals, []);
    ui.settle(700);
    ui.settle(0);
    ui.settle(800);
    assert.deepEqual(ui.reveals, reduced ? [] : [900]);
  }
});

test("Reduce Motion preserves the upright first glyph and freezes the entire SVG on scroll", async t => {
  const ui = await home(t, { reduced: true });
  const first = ui.settle(0);
  assertGlyph(cloud(first), 0);
  assert.deepEqual(ui.settle(640), first);
});

test("signed-in Home also shows the Litho scene without losing the learner's study actions", async t => {
  const ui = await home(t, { signedIn: true });
  assert.match(ui.text(), /Welcome back, Jane/);
  assert.ok(ui.button(/My plan/i));
  const dashboard = ui.all("view").find(v => v.onLayout && v.style.paddingVertical === 32);
  dashboard.onLayout({nativeEvent: {layout: {y:3000}}});
  await ui.press(/My plan/i);
  assert.deepEqual(ui.jumps, [{y:2894, animated:true}]);
  assert.ok(ui.settle(0).length > 0);
  assertGlyph(cloud(ui.settle(320)), 1);
  await ui.press(/My lesson/);
  await ui.press(/VIEW PROGRESS/);
  await ui.press(/REVIEW NOW/);
  assert.deepEqual(ui.routes, ["/learn/start?from=home", "/profile/progress", "/vocabulary?due=1"]);
});

test("the full Home sequence uses web distances and keeps both live hero actions", async t => {
  const ui = await home(t, {contentHeight: 4100});
  assert.match(ui.text(), /Mandarin tones and vocabulary/);
  assert.match(ui.text(), /HSK Exams/);
  assert.match(ui.text(), /Choose your level/);
  assert.deepEqual([...ui.strips].map(s => [s.durationMs, !!s.reverse]), [[30000,false],[32000,false],[35000,true],[30000,false]]);
  assert.ok([...ui.strips].flatMap(s => s.items).some(item => item.label === "HSK 6"));
  assertGlyph(cloud(ui.settle(1066)), 1);
  assertGlyph(cloud(ui.settle(2132)), 2);
  await ui.press(/Take a Free HSK Mock/i);
  await ui.press(/Practice Vocabulary/i);
  await ui.press(/Learn Chinese/);
  await ui.press(/Listening Lab/);
  assert.deepEqual(ui.routes, ["/(tabs)/exams", "/(tabs)/vocabulary", "/(tabs)/learn", "/learn/hsk/listening"]);
});
