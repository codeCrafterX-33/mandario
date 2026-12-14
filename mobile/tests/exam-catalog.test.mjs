import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { act, useSyncExternalStore } from "react";
import { screen, loadModule } from "./study-screen-host.mjs";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

const sample = {
  id: "a", title: "Starter sample", slug: "sample", hskLevel: 1, price: 0,
  examType: "HSK_MOCK", subjects: ["Listening", "Reading"], duration: 10, questionCount: 5,
};
const partial = {
  id: "b", title: "H50000", slug: "hsk-5-h50000", hskLevel: 5, price: 0,
  examType: "HSK_MOCK", subjects: ["Listening", "Reading", "Grammar"], duration: 85, questionCount: 90,
  paper: { edition: "HSK 2.0", scope: "Listening and reading practice", listeningCount: 45, readingCount: 45, writingCount: 0 },
};
const categories = [
  { id: "free", slug: "free-practice", name: "Diagnostic", exams: [sample] },
  { id: "upper", slug: "hsk-5-6", name: "Advanced", exams: [partial] },
];

function mount(t, route, params, data, overrides = {}) {
  return screen(t, route, async () => data, {
    "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({}) },
    "react-native": { AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
    "expo-audio": { createAudioPlayer: () => assert.fail("Unexpected audio"), setAudioModeAsync: async () => {} },
    "@/features/exam/timedPaper": timedPaper,
    "expo-video": { useVideoPlayer: () => ({ pause() {}, play() {} }), VideoView: () => null },
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native-reanimated": { useReducedMotion: () => true },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
    "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: () => null },
    ...overrides,
  }, { "../(tabs)/exams": "../app/(tabs)/exams.tsx" });
}

test("HSK header videos resume on foreground only for focused, unpaused screens", async t => {
  const listeners = new Set();
  const AppState = {
    currentState: "active",
    addEventListener(event, callback) {
      assert.equal(event, "change");
      listeners.add(callback);
      return { remove: () => listeners.delete(callback) };
    },
  };
  const focusListeners = new Set();
  let focused = true;
  const subscribe = callback => {
    focusListeners.add(callback);
    return () => focusListeners.delete(callback);
  };
  const setFocus = value => act(() => {
    focused = value;
    for (const callback of focusListeners) callback();
  });
  let playing = false;
  const player = { play() { playing = true; }, pause() { playing = false; } };
  const change = state => act(() => {
    AppState.currentState = state;
    // iOS Expo Video pauses the native player on background, but not vice versa.
    if (state === "background") player.pause();
    for (const callback of listeners) callback(state);
  });
  const ui = await mount(t, "(tabs)/exams", { level: "1" }, { categories }, {
    "react-native": { AppState },
    "@react-navigation/native": { useIsFocused: () => useSyncExternalStore(subscribe, () => focused) },
    "react-native-reanimated": { useReducedMotion: () => false },
    "expo-video": { useVideoPlayer: (_, setup) => { setup(player); return player; }, VideoView: () => null },
  });
  assert.equal(playing, true);
  assert.equal(player.muted, true);
  assert.equal(player.loop, true);
  await change("background");
  assert.equal(playing, false);
  await change("active");
  assert.equal(playing, true, "foreground should resume without a tab switch");
  await ui.press(/Pause background animation/);
  await change("background");
  await change("active");
  assert.equal(playing, false, "honor an explicit pause");
  await ui.press(/Play background animation/);
  assert.equal(playing, true);
  await setFocus(false);
  await change("background");
  await change("active");
  assert.equal(playing, false, "do not play on a hidden tab");
  await change("background");
  await setFocus(true);
  assert.equal(playing, false, "do not play before the app is active");
  await change("active");
  assert.equal(playing, true);
  assert.equal(listeners.size, 1);
});

test("HSK directory and overview keep the artwork and suppress empty results until resolved", async t => {
  for (const [route, params, label, result, ready] of [
    ["hsk-exams/[category]", { category: "level-5" }, "Loading exam catalog", { categories }, /H50000/],
    ["exam/[slug]/index", { slug: partial.slug }, "Loading exam details", { exam: partial }, /Start Exam/],
  ]) {
    const request = Promise.withResolvers();
    const ui = await mount(t, route, params, request.promise);
    assert.ok(ui.all("image").length > 0);
    assert.deepEqual(ui.busyLabels(), [label]);
    assert.doesNotMatch(ui.text(), /No practice papers|Loading…|Start Exam/i);
    await act(async () => request.resolve(result));
    assert.deepEqual(ui.busyLabels(), []);
    assert.match(ui.text(), ready);
  }
});

test("the HSK level route filters across categories and can return to every paper", async t => {
  let bookLevel;
  const ui = await mount(t, "hsk-exams/[category]", { category: "level-5" }, { categories }, {
    "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: ({ initialLevel }) => { bookLevel = initialLevel; return null; } },
  });
  assert.match(ui.text(), /H50000/);
  assert.equal(ui.all("view").filter(v => v.testID === "studio-header-painting").length, 1);
  assert.equal(bookLevel, undefined);
  assert.match(ui.text(), /Build your word memory/);
  assert.doesNotMatch(ui.text(), /Starter sample/);
  assert.match(ui.text(), /HSK 2.0/);
  assert.match(ui.text(), /Listening and reading practice/);
  assert.match(ui.text(), /Free/);
  assert.doesNotMatch(ui.text(), /writing/i);
  await ui.press(/show all exams/i);
  assert.match(ui.text(), /Starter sample/);
});

test("the level query is honored without breaking a literal category route", async t => {
  for (const params of [{ level: "1" }, { category: "free-practice" }]) {
    const ui = await mount(t, "(tabs)/exams", params, { categories });
    assert.match(ui.text(), /Starter sample/);
    assert.doesNotMatch(ui.text(), /H50000/);
  }
});

test("the HSK index route preserves the web level parameter when it opens the tab", async t => {
  let destination;
  await screen(t, "hsk-exams/index", async () => ({}), {
    "expo-router": {
      useLocalSearchParams: () => ({ level: "3" }),
      Redirect: ({ href }) => { destination = href; return null; },
    },
  });
  assert.deepEqual(destination, { pathname: "/(tabs)/exams", params: { level: "3" } });
});

test("the exam overview uses real section counts, not the number of subject tags", async t => {
  const ui = await mount(t, "exam/[slug]/index", { slug: partial.slug }, { exam: partial, listening: null });
  assert.match(ui.text(), /HSK 2.0/);
  assert.match(ui.text(), /Listening and reading practice/);
  assert.match(ui.text(), /45 listening.*45 reading/i);
  assert.doesNotMatch(ui.text(), /Grammar|writing|Full paper/i);
});

test("native exam backgrounds preserve every pixel of the original web paintings", async () => {
  const { default: sharp } = await import("sharp");
  for (const file of ["exam-start-lotus", "exam-intro-landscape"]) {
    const png = file === "exam-intro-landscape" ? "exam-intro-landscape-native.png" : "exam-start-lotus.png";
    const native = readFileSync(new URL("../assets/" + png, import.meta.url));
    const web = readFileSync(new URL("../../public/images/mandario/" + file + ".webp", import.meta.url));
    const [a, b] = await Promise.all([native, web].map(image => sharp(image).raw().toBuffer({ resolveWithObject: true })));
    assert.equal(a.info.width, b.info.width);
    assert.equal(a.info.height, b.info.height);
    assert.ok(a.data.equals(b.data), file);
    if (file === "exam-intro-landscape") {
      assert.ok(readFileSync(new URL("../assets/" + file + ".webp", import.meta.url)).equals(web), "hero unchanged");
    }
  }
});

function metroLotus(downloadAsync) {
  return loadModule("../src/features/exam/examLotus.ts", {
    "../../../assets/exam-start-lotus.png": 102,
    "react-native": { Image: { resolveAssetSource: () => ({ uri: "https://example.test/metro/lotus.png" }) } },
    "expo-asset": { Asset: { fromModule: id => {
      assert.equal(id, 102, "only the shared lotus is warmed");
      return { downloadAsync };
    } } },
  });
}

const firstFrame = ui => ui.all("image").find(i => i.testID === "exam-lotus-first-frame");
const frameStyle = image => Object.assign({}, ...image.style);

test("the initial frame is a small rendition of the same lotus, not a network placeholder", async () => {
  const { default: sharp } = await import("sharp");
  const { lotusFrame } = loadModule("../src/features/exam/examLotusFrame.generated.ts");
  assert.match(lotusFrame.uri, /^data:image\/jpeg;base64,/);
  assert.ok(lotusFrame.uri.length < 16 * 1024);
  const jpeg = Buffer.from(lotusFrame.uri.split(",")[1], "base64");
  const {data, info} = await sharp(jpeg).raw().toBuffer({resolveWithObject: true});
  assert.equal(info.width / info.height, 1536 / 1024);
  const reference = await sharp(readFileSync(new URL("../assets/exam-start-lotus.png", import.meta.url)))
    .resize(info.width).raw().toBuffer();
  const totalError = data.reduce((sum, v, i) => sum + Math.abs(v - reference[i]), 0);
  assert.ok(totalError / data.length < 5, "the visible frame should closely match the full painting");
});

test("one pending directory warm covers both screens and later remounts without gating controls", async t => {
  const request = Promise.withResolvers();
  let downloads = 0;
  const asset = metroLotus(() => { downloads++; return request.promise; });
  const opts = { "@/features/exam/examLotus": asset };
  await mount(t, "(tabs)/exams", {}, { categories }, opts);
  assert.equal(downloads, 0, "not at boot or on the landing page");
  await mount(t, "hsk-exams/[category]", {category:"level-1"}, { categories }, opts);
  assert.equal(downloads, 1);
  const open = route => mount(t, "exam/[slug]/" + route, { slug: sample.slug }, {exam: sample}, opts);
  const overview = await open("index");
  const ready = await open("start");
  assert.ok(overview.button(/^Start Exam$/));
  assert.ok(ready.button(/^Begin Exam$/));
  for (const ui of [overview, ready]) {
    const initial = firstFrame(ui);
    assert.equal(frameStyle(initial).opacity, 0.78);
    assert.equal(frameStyle(initial).width, 844 * 1536 / 1024);
    assert.equal(initial.fadeDuration, 0);
    assert.equal(initial.accessible, false);
    assert.equal(initial.resizeMode, "cover");
    assert.equal(ui.all("image").filter(i => i.source === 102).length, 0, "no competing remote request");
  }
  const localUri = "file:///cached.png";
  await act(async () => request.resolve({ localUri }));
  const again = await open("index");
  assert.equal(downloads, 1, "remounts reuse the local file");
  for (const ui of [overview, ready, again]) {
    const preview = frameStyle(firstFrame(ui));
    const full = () => ui.all("image").find(i => i.source.uri === localUri);
    assert.equal(frameStyle(full()).opacity, 0);
    await act(async () => full().onLoad());
    assert.equal(firstFrame(ui), undefined);
    assert.deepEqual(frameStyle(full()), preview, "same size, position and opacity, no double wash");
  }
});

test("a cold deep link keeps its inline frame if the full source fails, then retries on the next mount", async t => {
  let n = 0;
  const asset = metroLotus(async () => {
    if (++n === 1) throw new Error("offline");
    return {localUri: "file:///restored.png"};
  });
  const open = () => mount(t, "exam/[slug]/start", {slug: sample.slug}, {exam: sample}, {"@/features/exam/examLotus": asset});
  const ui = await open();
  assert.equal(n, 1);
  await act(async () => ui.all("image").find(i => i.source === 102).onError());
  assert.ok(firstFrame(ui));
  assert.ok(ui.button(/^Begin Exam$/));
  const next = await open();
  assert.equal(n, 2);
  assert.ok(next.all("image").find(i => i.source.uri === "file:///restored.png"));
});

test("returning from Control Center redraws just the focused exam backdrop, never clearing it before load", async t => {
  for (const route of ["exam/[slug]/index", "exam/[slug]/start"]) {
    const listeners = new Set();
    const AppState = { currentState: "active", addEventListener(_, fn) {
      listeners.add(fn);
      return { remove: () => listeners.delete(fn) };
    } };
    const change = async state => act(async () => {
      AppState.currentState = state;
      for (const listener of listeners) listener(state);
    });
    const ui = await mount(t, route, { slug: sample.slug }, { exam: sample, listening: null }, { "react-native": { AppState } });
    const layers = () => ui.all("image").filter(view => view.source === 102);
    const keys = () => ui.all("view").find(view => view.testID === "exam-overview-painting").children[0].map(layer => layer.key);
    const confirm = route.endsWith("/start");
    if (confirm) await ui.press(/^Begin Exam$/);
    assert.deepEqual(keys(), ["-1", "0"]);
    await act(async () => layers()[0].onLoad());
    assert.deepEqual(keys(), ["0"]);
    await change("active");
    await change("inactive");
    assert.deepEqual(keys(), ["0"]);
    await change("active");
    assert.deepEqual(keys(), ["0", "1"]);
    assert.deepEqual(layers().map(layer => Object.assign({}, ...layer.style).opacity), [0.78, 0]);
    await change("active");
    assert.deepEqual(keys(), ["0", "1"], "a duplicate active notification is not another interruption");
    await act(async () => layers()[1].onLoad());
    assert.deepEqual(keys(), ["1"]);
    assert.equal(Object.assign({}, ...layers()[0].style).opacity, 0.78);

    await change("inactive");
    await change("background");
    await change("active");
    assert.deepEqual(keys(), ["1", "2"]);
    const stale = layers()[1];
    await change("inactive");
    await change("active");
    await act(async () => stale.onLoad());
    assert.deepEqual(keys(), ["1", "3"], "stale onLoad must not replace the live layer");
    await act(async () => layers()[1].onError());
    assert.deepEqual(keys(), ["1"], "a failed redraw preserves the old native view");
    if (confirm) assert.ok(ui.button(/^Not yet$/), "the briefing did not remount");
    else assert.ok(ui.button(/^Start Exam$/));
  }
});

test("the lotus stays centered in landscape and a hidden route never queues a redraw", async t => {
  const listeners = new Set();
  const AppState = { currentState: "active", addEventListener(_, fn) {
    listeners.add(fn);
    return { remove: () => listeners.delete(fn) };
  } };
  const ui = await mount(t, "exam/[slug]/start", { slug: sample.slug }, { exam: sample }, {
    "react-native": { AppState, useWindowDimensions: () => ({ width: 844, height: 390, fontScale: 1 }) },
    "@react-navigation/native": { useIsFocused: () => false },
  });
  const [image] = ui.all("image");
  assert.equal(image.resizeMode, "cover");
  assert.equal(Object.assign({}, ...image.style).width, 844);
  assert.equal(listeners.size, 0);
});

test("H10902 shows a single overview with its real metrics, warning and start or resume action", async t => {
  const exam = { ...sample, title: "HSK 1 · H10902 Full Paper", duration: 35, questionCount: 40, slug: "hsk-1-h10902",
    paper: { edition: "HSK 2.0", scope: "Full paper", listeningCount: 20, readingCount: 20, writingCount: 0 } };
  for (const activeAttempt of [null, { attemptId: "running" }]) {
    const ui = await mount(t, "exam/[slug]/index", { slug: exam.slug }, { exam, listening: { audioUrl: "/api/exam-media/hsk-1-h10902/listening.mp3", listeningSeconds: 872 }, activeAttempt });
    assert.equal(ui.all("view").filter(view => view.testID === "exam-overview-card").length, 1);
    const [hero, details] = ui.all("scroll")[0].children;
    assert.equal(hero.props.style.height, 170);
    assert.equal(hero.props.children[0].props.source, 101, "bundled pine landscape");
    assert.equal(details.type.name, "GlowingExamCard");
    assert.equal(ui.all("text").filter(v => v.children === exam.title).length, 1);
    assert.match(ui.text(), /HSK LEVEL 1 HSK 1 · H10902 Full Paper HSK 1 Free 34 min 32 sec 40 questions Listening · Reading/);
    if (activeAttempt) assert.match(ui.text(), /timer is running/);
    else assert.doesNotMatch(ui.text(), /timer starts|headphones/i);
    const cta = ui.button(activeAttempt ? /^Resume Exam$/ : /^Start Exam$/);
    assert.deepEqual(cta.accessibilityState, { disabled: false, busy: false });
    assert.ok(cta.style({ pressed: false })[0].minHeight >= 44);
    const painting = ui.all("view").find(view => view.testID === "exam-overview-painting");
    assert.equal(painting.pointerEvents, "none");
    assert.equal(painting.importantForAccessibility, "no-hide-descendants");
    const art = ui.all("image").find(view => view.source === 102);
    assert.equal(art.source, 102, "bundled lotus");
    assert.notDeepEqual(art.source, hero.props.children[0].props.source);
    assert.equal(art.resizeMode, "cover");
    assert.equal(art.fadeDuration, 0);
    const cover = Object.assign({}, ...art.style);
    assert.equal(cover.left, 0);
    assert.equal(cover.width, 844 * 1536 / 1024);
    assert.equal(cover.height, "100%");
    await act(async () => art.onLoad());
    assert.equal(ui.all("image").length, 2, "fixed painting and distinct landscape hero");
  }
});

test("a quiz opens as a quiz, without assigning an archived HSK edition", async t => {
  const exam = { ...sample, title: "Reading drill", examType: "READING_QUIZ" };
  const ui = await mount(t, "exam/[slug]/index", { slug: exam.slug }, { exam, listening: null });
  assert.ok(ui.button(/^Start Quiz$/));
  assert.doesNotMatch(ui.text(), /HSK 2\.0|timed exam/i);
});

test("quiz tabs reflect available checkpoints and fall back from a missing level", async t => {
  const ui = await mount(t, "quizzes/index", { level: "6" }, {
    checkpoints: [{ id: "first", title: "Introductions", hskLevel: 1, unitNumber: 1, duration: 5,
      lessonRange: "Lessons 1–4", questionCount: 8, subjects: ["Listening", "Reading"] }],
    skillDrills: [{ id: "drill", title: "Grammar", questionCount: 4, categoryName: "Daily life", isFree: true }],
  });
  assert.ok(ui.button(/^HSK 1$/));
  assert.ok(!ui.button(/^HSK 6$/));
  assert.match(ui.text(), /Introductions/);
  assert.match(ui.text(), /8 questions/i);
  await ui.press(/^Skill drills$/);
  assert.doesNotMatch(ui.text(), /Introductions/);
  assert.match(ui.text(), /Free/);
  await ui.press(/^Unit checkpoints$/);
  assert.match(ui.text(), /Introductions/);
});

test("the HSK Exams landing header shows the Mandario home wordmark without replacing the level back link", async t => {
  const routes = [];
  const landing = await mount(t, "(tabs)/exams", {}, {categories}, {
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({push: href => routes.push(href)}) },
  });
  const wordmark = landing.button(/^Mandario home$/);
  assert.ok(wordmark);
  assert.equal(wordmark.accessibilityRole, "link");
  await landing.press(/^Mandario home$/);
  assert.deepEqual(routes, ["/(tabs)"]);
  const level = await mount(t, "hsk-exams/[category]", {category: "level-5"}, {categories});
  assert.ok(!level.button(/^Mandario home$/));
  assert.ok(level.button(/^← Home$/).style.minHeight >= 48);
});

test("the landing page opens a dedicated book without listing every paper", async t => {
  let open, destination;
  const ui = await mount(t, "(tabs)/exams", {}, {categories}, {
    "@/features/hsk/HskDepthExplorer": { HskDepthExplorer: props => { open = props.onOpen; return null; } },
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({push: href => { destination = href; }}) },
  });
  assert.doesNotMatch(ui.text(), /Starter sample|H50000/);
  open(3);
  assert.deepEqual(destination, { pathname:"/hsk-exams/[category]",params:{category:"level-3"} });
});

test("the directory expands by six and routes to the learner's attempt or results", async t => {
  let destination;
  const exams = Array.from({length:8},(_,i)=>({...sample,id:String(i),title:"Paper "+i,slug:"paper-"+i}));
  const data = {categories:[{...categories[0],exams}],progressByExamId:{
    0:{status:"active",attemptId:"a"},1:{status:"completed",attemptId:"b",score:90}
  }};
  const ui = await mount(t,"hsk-exams/[category]",{category:"level-1"},data,{
    "expo-router": {useLocalSearchParams:()=>({category:"level-1"}),useRouter:()=>({push:href=>{destination=href;}})}
  });
  assert.doesNotMatch(ui.text(),/Paper 7/);
  await ui.press(/Show more exams/);
  assert.match(ui.text(),/Paper 7/);
  await ui.press(/Resume exam/);
  assert.deepEqual(destination,{pathname:"/exam/[slug]/attempt",params:{slug:"paper-0",attemptId:"a"}});
  await ui.press(/Review results/);
  assert.deepEqual(destination,{pathname:"/results/[attemptId]",params:{attemptId:"b"}});
  await ui.press(/Show fewer/);
  assert.doesNotMatch(ui.text(),/Paper 7/);
});

test("entry cards sit lower on portrait phones but avoid excess space in landscape or large type", async t => {
  for (const [width, height, fontScale, expected] of [[390, 844, 1, 56], [844, 390, 1, 32], [390, 844, 1.6, 32]]) {
    for (const route of ["exam/[slug]/index", "exam/[slug]/start"]) {
      const ui = await mount(t, route, { slug: sample.slug }, { exam: sample, listening: null }, {
        "react-native": { useWindowDimensions: () => ({ width, height, fontScale }),
          AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
      });
      const content = Object.assign({}, ...ui.all("scroll")[0].contentContainerStyle);
      assert.equal(content.paddingTop, expected, route);
      assert.equal(content.paddingBottom, 48);
    }
  }
});

test("Start Exam opens the exact-time lotus confirmation and both decisions before Start listening are read-only", async t => {
  const exam = { ...sample, title: "HSK 1 · H10902 Full Paper", duration: 35, questionCount: 40, slug: "hsk-1-h10902",
    paper: { edition: "HSK 2.0", scope: "Full paper", listeningCount: 20, readingCount: 20, writingCount: 0 } };
  const data = { exam, listening: { audioUrl: "/api/exam-media/hsk-1-h10902/listening.mp3", listeningSeconds: 872 } };
  const routes = [];
  const router = { push: path => routes.push(path), canGoBack: () => true, back: () => routes.push("back") };
  const options = { "expo-router": { useLocalSearchParams: () => ({ slug: exam.slug }), useRouter: () => router },
    "@/components/usePreviousPage": { usePreviousPage: () => ({ routeName: "exam/[slug]/index", routeSlug: exam.slug }) },
    "react-native": { useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 2 }),
      AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } } };
  const overview = await mount(t, "exam/[slug]/index", {}, data, options);
  assert.equal(Object.assign({}, ...overview.all("scroll")[0].contentContainerStyle).paddingTop, 32);
  assert.equal(overview.button(/^Start Exam$/).style({ pressed: false })[0].alignSelf, "stretch");
  await overview.press(/^Start Exam$/);
  assert.deepEqual(routes, [{ pathname: "/exam/[slug]/start", params: { slug: exam.slug } }]);
  const ui = await mount(t, "exam/[slug]/start", {}, data, options);
  assert.ok(ui.all("view").some(view => view.testID === "exam-start-confirmation"));
  await act(async () => ui.all("image").find(i => i.source === 102).onLoad());
  assert.equal(ui.all("image").length, 1);
  assert.equal(ui.all("image")[0].source, 102, "bundled lotus");
  assert.match(ui.text(), /Ready to begin HSK 1 · H10902 Full Paper 34 min 32 sec 40 questions HSK 2.0 · Full paper/);
  assert.match(ui.text(), /20 listening questions in 14 min 32 sec.*3 min to check listening answers.*20 reading questions in 17 min/);
  assert.doesNotMatch(ui.text(), /35 minutes|headphones|timer starts|writing|Start listening/);
  assert.equal(ui.all("message").length, 1);
  assert.match(ui.all("message")[0].message, /^Use headphones\. The timer starts when the audio begins.*leave/);
  assert.ok(ui.all("text").every(node => !node.numberOfLines));
  const content = Object.assign({}, ...ui.all("scroll")[0].contentContainerStyle);
  assert.equal(content.paddingTop, 32);
  assert.equal(content.paddingHorizontal, 12);
  const begin = ui.button(/^Begin Exam$/).style({ pressed: false })[0];
  assert.equal(begin.flexGrow, 1);
  assert.ok(begin.minHeight >= 48);
  await ui.press(/^Begin Exam$/);
  const overlay = ui.all("view").find(v => v.accessibilityViewIsModal);
  assert.equal(Object.assign({}, ...overlay.style).paddingHorizontal, 12);
  assert.equal(ui.all("scroll").length, 2, "both the instruction card and briefing can scroll");
  assert.match(ui.text(), /Before you begin .*Listening 14 min 32 sec Check listening answers 3 min Reading 17 min/);
  assert.ok(ui.button(/^Start listening$/));
  await ui.press(/^Not yet$/);
  assert.ok(!ui.button(/^Start listening$/));
  await ui.press(/^Cancel$/);
  assert.deepEqual(routes.slice(1), ["back"]);
});

test("other papers use server timings, include writing when present, and support retake and deep-link cancellation", async t => {
  const exam = { ...partial, slug: "new-paper", title: "Test specimen", questionCount: 94,
    paper: { ...partial.paper, scope: "Custom paper", writingCount: 4 } };
  const detail = { exam, hasPreviousAttempt: true,
    listening: { audioUrl: "/api/exam-media/new-paper/listening.mp3", listeningSeconds: 611,
      transferSeconds: 37, readingSeconds: 1800, writingSeconds: 240 } };
  const routes = [];
  const router = { push: path => routes.push(path), canGoBack: () => false, replace: path => routes.push(path) };
  const options = { "expo-router": { useLocalSearchParams: () => ({ slug: exam.slug }), useRouter: () => router } };
  const overview = await mount(t, "exam/[slug]/index", {}, detail, options);
  await overview.press(/^Start Exam$/);
  assert.deepEqual(routes[0], { pathname: "/exam/[slug]/start", params: { slug: exam.slug } });
  const ui = await mount(t, "exam/[slug]/start", {}, detail, options);
  assert.match(ui.text(), /Ready to retake Test specimen 44 min 48 sec 94 questions/);
  assert.match(ui.text(), /45 listening questions in 10 min 11 sec.*37 sec to check listening answers.*45 reading questions in 30 min.*4 writing questions in 4 min/);
  await ui.press(/^Begin Retake$/);
  assert.match(ui.text(), /Writing 4 min/);
  await ui.press(/^Not yet$/);
  await ui.press(/^Cancel$/);
  assert.deepEqual(routes[1], { pathname: "/exam/[slug]", params: { slug: exam.slug } });
});

test("an active paper opened via the confirmation route redirects to that attempt without a second start", async t => {
  const destinations = [];
  const ui = await mount(t, "exam/[slug]/start", {}, { exam: partial, activeAttempt: { attemptId: "existing" } }, {
    "expo-router": { useLocalSearchParams: () => ({ slug: partial.slug }), useRouter: () => ({}),
      Redirect: ({ href }) => { destinations.push(href); return null; } },
  });
  assert.deepEqual(destinations, [{ pathname: "/exam/[slug]/attempt", params: { slug: partial.slug, attemptId: "existing" } }]);
  assert.ok(!ui.button(/Begin|Start/));
});

test("HSK 6 checkpoints are ordered by unit, not counted as mock papers, and open as quizzes", async t => {
  const paper = { ...partial, title: "H61000", hskLevel: 6, slug: "hsk-6-h61000", subjects: ["Listening", "Reading"] };
  const units = [1, 10, 2].map(unit => ({
    ...sample, id: String(unit), title: `HSK 6 Unit ${unit} Checkpoint`,
    slug: `hsk-6-unit-${unit}-checkpoint`, hskLevel: 6, examType: "READING_QUIZ", duration: 5, questionCount: 12,
  }));
  const ui = await mount(t, "(tabs)/exams", { level: "6" }, {
    categories: [{ ...categories[1], exams: [paper, ...units] }],
  });
  assert.match(ui.text(), /Showing 1 of 1/);
  assert.match(ui.text(), /Skill quizzes \(3\)/);
  assert.match(ui.text(), /Unit 1 Checkpoint.*Unit 2 Checkpoint.*Unit 10 Checkpoint/);
  const exam = units[1];
  const overview = await mount(t, "exam/[slug]/index", { slug: exam.slug }, { exam, listening: null });
  assert.ok(overview.button(/^Start Checkpoint$/));
  assert.doesNotMatch(overview.text(), /HSK 2\.0|timed exam/i);
});

test("the Elementary checkpoint overview keeps the full title and does not call a quiz a mock exam", async t => {
  const { default: data } = await import("../../content/course/elementary-1/unit-checkpoints.json", { with: { type: "json" } });
  const { questions, ...record } = data.at(-1);
  const exam = { ...record, hskLevel: null, questionCount: questions.length,
    category: { name: "Elementary Comprehensive I", slug: record.categorySlug } };
  const ui = await mount(t, "exam/[slug]/index", { slug: exam.slug }, { exam, listening: null }, {
    "react-native": {
      useWindowDimensions: () => ({ width: 320, height: 700, fontScale: 2 }),
      AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) },
    },
  });
  assert.ok(ui.button(/^Start Checkpoint$/));
  assert.match(ui.text(), /CHECKPOINT Elementary Comprehensive I Unit 6 Checkpoint · Experiences & Fluency/);
  assert.doesNotMatch(ui.text(), /MOCK EXAM|HSK LEVEL|HSK 2\.0/);
});
