import assert from "node:assert/strict";
import { test } from "node:test";
import React, { act } from "react";
import * as courseRoutes from "../src/features/learn/courseRoutes.ts";
import * as coverTiming from "../../lib/course-chooser-motion.ts";
import * as shelfMath from "../src/features/learn/shelfMath.ts";
import editions from "../src/features/learn/courseRoadmaps.generated.json" with { type: "json" };
import hskOne from "../../content/course/hsk-1/manifest.json" with { type: "json" };
import { screen } from "./study-screen-host.mjs";

const lesson = (slug, number) => ({
  slug, number, unitNumber: 1, title: slug, pinyin: "hǎo", chinese: "好", minutes: 20, stepCount: 4,
});
const tracks = [
  { id: "elementary-1", title: "Elementary Comprehensive I", lessonCount: 30, totalLessons: 30, units: [], lessons: [lesson("hello", 1)] },
  { id: "hsk-1", lessonCount: 12, totalLessons: 12, units: [], lessons: [lesson("one", 1)] },
  { id: "hsk-2", lessonCount: 9, totalLessons: 12, units: [], lessons: [lesson("first", 1), lesson("next", 8)] },
];
const courseAction = { title: "Dinner", detail: "HSK 2 · Lesson 8", href: "/learn/next?activity=tones", action: "Continue lesson" };
const vocabulary = { title: "Words due", detail: "Review a few words", href: "/vocabulary?due=1&track=hsk-2", action: "Review vocabulary" };

async function library(t, route, {
  params = {}, reduced = true, nextAction = courseAction, actualMenu = false, width = 390,
  courses = { tracks, progress: { next: ["dialogue"] } }, overview = { nextAction, courseAction, authenticated: true },
} = {}) {
  const routes = [], requests = [], timings = [];
  let frame, stage, reactToFrame;
  const repeats = [];
  const group = ({ children }) => children;
  const none = () => null;
  const Modal = ({ visible, children, onShow }) => {
    React.useEffect(() => { if (visible) onShow?.(); }, [visible]);
    return visible ? children : null;
  };
  const gesture = {};
  const pan = new Proxy({}, { get: (_, method) => value => { gesture[method] = value; return pan; } });
  const ui = await screen(t, route, async (path) => {
    requests.push(path);
    if (path === "/api/mobile/courses") return courses;
    if (path === "/api/learn/progress") return { userId: "learner", progress: {} };
    if (path.startsWith("/api/mobile/bootstrap")) return overview;
    throw new Error("Unexpected request: " + path);
  }, {
    "expo-router": { useRouter: () => ({ push: target => routes.push(target) }), useLocalSearchParams: () => params, usePathname: () => "/learn" },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native-gesture-handler": { Gesture: { Pan: () => pan }, GestureDetector: group },
    "react-native": { Modal, useWindowDimensions: () => ({ width, height: 844 }), AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
    "react-native-svg": { __esModule: true, default: none, Defs: none, LinearGradient: none, Pattern: none, Stop: none, Line: none, Rect: none },
    "lucide-react-native": { ArrowLeft: none, ArrowRight: none, Hand: none, Play: none, Headphones: none, PenLine: none,
      ...(actualMenu && { BookOpen: none, Brain: none, ChevronRight: none, ClipboardList: none, Home: none, Layers: none,
        ListChecks: none, Menu: none, Settings: none, User: none, X: none, BarChart3: none, NotebookPen: none, Library: none }) },
    "react-native-reanimated": {
      __esModule: true, default: { View: group, Text: none },
      Easing: { bezier: () => undefined }, useReducedMotion: () => reduced,
      useSharedValue: value => React.useRef({ value }).current,
      useAnimatedStyle: read => read(), useDerivedValue: read => ({ value: read() }),
      useAnimatedReaction(read, notify) {
        const previous = React.useRef(null);
        reactToFrame = () => { const value = read(); notify(value, previous.current); previous.current = value; };
      },
      runOnUI: fn => fn, runOnJS: fn => fn, interpolate: () => 0,
      useAnimatedRef: () => React.useRef(null), measure: () => stage,
      useFrameCallback: callback => { frame = callback; return { setActive() {} }; },
      withTiming(value, options, complete) { timings.push(options.duration); complete?.(true); return value; },
      withSequence: (...values) => values.at(-1),
      withRepeat: (value, count) => { repeats.push(count); return value; }, cancelAnimation() {},
    },
    "@/features/learn/courseRoutes": courseRoutes, "./courseRoutes": courseRoutes, "./shelfMath": shelfMath,
    "./courseRoadmaps.generated.json": editions,
    "@/features/learn/CourseWordBank": { CourseWordBank: none },
    "../../../../lib/course-chooser-motion": coverTiming,
  }, {
    ...(actualMenu ? { "@/components/StudyMenu": "../src/components/StudyMenu.tsx" } : {}),
    "@/features/learn/useCourseLibrary": "../src/features/learn/useCourseLibrary.ts",
    "@/features/learn/ContinueLearning": "../src/features/learn/ContinueLearning.tsx",
    "@/features/learn/CourseChooser": "../src/features/learn/CourseChooser.tsx",
    "@/features/learn/CourseTools": "../src/features/learn/CourseTools.tsx",
    "@/features/learn/BookOverview": "../src/features/learn/BookOverview.tsx",
    "@/features/learn/coursePage": "../src/features/learn/coursePage.ts",
    "@/features/learn/CourseRoadmap": "../src/features/learn/CourseRoadmap.tsx",
    "./BookOverview": "../src/features/learn/BookOverview.tsx",
    "@/features/learn/BookShelfHero": "../src/features/learn/BookShelfHero.tsx",
  });
  return { ...ui, routes, requests, timings, repeats, gesture, ticker: () => frame,
    settle: () => act(async () => {
      for (let i = 1; i <= 160; i++) {
        frame({ timestamp: i * 16, timeSincePreviousFrame: 16 });
        reactToFrame();
      }
    }),
    showShelf: async (pageY, timestamp = 1000) => {
      stage = { pageX: 0, pageY, width, height: 300 };
      await act(async () => frame({ timestamp, timeSincePreviousFrame: 16 }));
    },
  };
}

test("HSK shelf waits for 35% visibility, demonstrates three swipes, then yields to touch", async t => {
  const ui = await library(t, "learn/levels", { reduced: false });
  await ui.showShelf(740);
  assert.doesNotMatch(ui.text(), /Swipe left or right/);
  await ui.showShelf(739, 1500);
  assert.match(ui.text(), /Swipe left or right/);
  assert.deepEqual(ui.timings.slice(-3), [350, 700, 350]);
  assert.equal(ui.repeats.at(-1), 3);
  const hint = ui.all("view").find(view => view.accessibilityElementsHidden && view.pointerEvents === "none");
  assert.ok(hint, "the hint must not intercept gestures or accessibility");
  await act(async () => ui.all("view").find(view => view.onTouchStart).onTouchStart());
  await ui.showShelf(0, 2000);
  assert.doesNotMatch(ui.text(), /Swipe left or right/);
  await ui.press(/OPEN HSK 2 BOOKSHELF/);
  assert.equal(ui.routes[0].params.track, "hsk-2");
});

test("reduced motion shows the static shelf hint for 5.5s, not on wide or single-book shelves", async t => {
  const ui = await library(t, "learn/books", { params: { track: "hsk-2" } });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  await ui.showShelf(50);
  assert.equal(ui.repeats.length, 0);
  await act(async () => t.mock.timers.tick(5499));
  assert.match(ui.text(), /Swipe left or right/);
  await act(async () => t.mock.timers.tick(1));
  await ui.showShelf(50, 8000);
  assert.doesNotMatch(ui.text(), /Swipe left or right/);
  t.mock.timers.reset();
  for (const options of [{ params: { track: "hsk-1" } }, { params: { track: "hsk-2" }, width: 768 }]) {
    const other = await library(t, "learn/books", options);
    await other.showShelf(50);
    assert.doesNotMatch(other.text(), /Swipe left or right/);
  }
});

function hsk2Shelf(t, reduced = false) {
  const lessons = Array.from({ length: 12 }, (_, i) => ({
    ...lesson(`chapter-${i + 1}`, i + 1), unitNumber: 1 + Math.floor(i / 4),
  }));
  return library(t, "learn/books", {
    params: { track: "hsk-2" }, reduced,
    courses: { tracks: [{ ...tracks[2], lessons }], progress: {} },
    overview: { authenticated: true, lastLessonSlug: "chapter-1" },
  });
}

test("HSK 2 keeps a stable shelf through reverse wrap, rapid arrows, unit jumps and an interrupted swipe", async t => {
  const ui = await hsk2Shelf(t);
  const preview = () => ui.all("button").filter(b => b.accessible && b.accessibilityLabel?.startsWith("Preview chapter-"))
    .map(b => b.accessibilityLabel);
  const ticker = ui.ticker();
  const originalImages = ui.all("image");
  assert.deepEqual(preview(), ["Preview chapter-1, Last studied"]);
  await ui.press(/^Previous lesson$/);
  await ui.settle();
  assert.deepEqual(preview(), ["Preview chapter-12"]);
  assert.equal(ui.ticker(), ticker, "caption changes must not restart the frame callback");
  assert.ok(originalImages.filter(view => ui.all("image").includes(view)).length >= 10, "unchanged books should not render again");
  const next = ui.button(/^Next lesson$/);
  await act(async () => { for (let i = 0; i < 14; i++) next.onPress(); });
  await ui.settle();
  assert.deepEqual(preview(), ["Preview chapter-2"]);
  await ui.press(/^UNIT 3 · L9–12$/);
  await ui.settle();
  assert.deepEqual(preview(), ["Preview chapter-9"]);
  ui.gesture.onBegin({ absoluteX: 90 });
  ui.gesture.onStart({ absoluteX: 100, translationX: 0 });
  ui.gesture.onUpdate({ absoluteX: 174, translationX: 74 });
  ui.gesture.onFinalize({}, false);
  await ui.settle();
  assert.deepEqual(preview(), ["Preview chapter-7"]);
  await ui.press(/^ALL \/ 全部$/);
  await ui.settle();
  assert.deepEqual(preview(), ["Preview chapter-1, Last studied"]);
  await ui.press(/^START LESSON 1 →$/);
  assert.equal(ui.routes.at(-1).params.slug, "chapter-1");
});

for (const reduced of [false, true]) {
  test(`HSK 2 drag does not click; a side tap centers, then previews and returns (${reduced ? "reduced" : "standard"} motion)`, async t => {
    const ui = await hsk2Shelf(t, reduced);
    await ui.showShelf(190);
    const face = label => ui.all("button").find(b => b.accessible && b.accessibilityLabel === label);
    const g = ui.gesture;
    // iOS resets translation to 0 on activation. The full 32pt movement
    // crosses half a pitch; the 20pt after activation alone would not.
    g.onBegin({ absoluteX: 190 });
    g.onStart({ absoluteX: 178, translationX: 0 });
    g.onUpdate({ absoluteX: 158, translationX: -20 });
    g.onFinalize({}, true);
    // A Pressable release may land before the first momentum frame.
    await act(async () => face("Preview chapter-1, Last studied").onPress());
    assert.ok(!ui.button(/^CLOSE/));
    await ui.settle();
    assert.ok(face("Preview chapter-2"));

    g.onBegin({ absoluteX: 291 });
    await act(async () => face("chapter-3").onPress());
    await ui.settle();
    assert.ok(!ui.button(/^CLOSE/));
    const centered = face("Preview chapter-3");
    assert.ok(centered);
    g.onBegin({ absoluteX: 195 });
    const start = ui.timings.length;
    await act(async () => { centered.onPress(); centered.onPress(); ui.button(/^Next lesson$/).onPress(); });
    assert.ok(ui.button(/^CLOSE/));
    await ui.press(/^CLOSE/);
    await ui.settle();
    assert.deepEqual(ui.timings.slice(start), reduced ? [0, 0] : [950, 760]);
    assert.ok(face("Preview chapter-3"));
    assert.deepEqual(ui.routes, []);
    await ui.press(/^Preview selected lesson$/);
    await ui.press(/^CLOSE/);
    await ui.press(/^PREVIEW CHAPTER/);
    await ui.press(/^OPEN LESSON/);
    assert.deepEqual(ui.routes, [{ pathname: "/learn/[slug]", params: { slug: "chapter-3", from: "books" } }]);
  });
}

test("Learn begins with the server's next activity, with review and reduced-motion direct navigation", async t => {
  const ui = await library(t, "(tabs)/learn");
  assert.ok(ui.requests.includes("/api/mobile/bootstrap"));
  assert.match(ui.text(), /Continue Learning.*Dinner.*Choose your Mandarin bookshelf/i);
  assert.match(ui.text(), /MANDARIO HSK 2.0 SERIES/);
  assert.match(ui.text(), /21 of 24 lessons ready/);
  await ui.press(/Continue lesson/i);
  await ui.press(/five-minute review/i);
  await ui.press(/browse HSK 1–6 levels/i);
  assert.deepEqual(ui.routes, [
    { pathname: "/learn/[slug]", params: { slug: "next", activity: "tones" } },
    "/learn/quick-review", { pathname: "/learn/levels", params: { from: "library" } },
  ]);
  assert.equal(ui.timings.length, 0);
});

test("Learn shows the real daily idiom and mini-course shelf", async t => {
  const ui = await library(t, "(tabs)/learn");
  assert.match(ui.text(), /Idiom of the day.*Literally.*In use/);
  assert.match(ui.text(), /Mini-courses.*Foundations/);
  assert.ok(ui.requests.includes("/api/learn/progress"));
  await ui.press(/Read the story/);
  assert.match(ui.routes[0], /^\/learn\/mini-courses\/chinese-idioms\?activity=idiom-[a-z]+$/);
});

test("Learn places both full-card practice actions after the books and keeps only the other shortcuts", async t => {
  const ui = await library(t, "(tabs)/learn");
  assert.match(ui.text(), /Browse HSK 1–6 levels → HSK 1–6 HSK Listening Lab .*Speaking Studio role-play\. Open Listening Lab → HSK 1–6 · HANDWRITING Character Lab .*stroke order, trace characters, and write from memory.*Open Character Lab → Placement Quick Review Revision/);
  for (const [title, cta] of [[/HSK Listening Lab/, /Open Listening Lab →/], [/Character Lab/, /Open Character Lab →/]]) {
    const card = ui.button(title);
    assert.equal(card.accessibilityRole, "button");
    assert.match(card.accessibilityLabel, title);
    assert.equal(ui.button(cta), card, "the CTA and copy should be one press target");
    await ui.press(cta);
  }
  const listeningFilter = ui.button(/^Listening$/);
  assert.equal(listeningFilter.accessibilityState.selected, false,
    "the shelf's Listening filter is separate from the full-card Listening Lab route");
  await ui.press(/^Listening$/);
  assert.equal(ui.button(/^Listening$/).accessibilityState.selected, true);
  assert.ok(!ui.button(/^Character Lab$/));
  for (const shortcut of [/^Placement$/, /^Quick Review$/, /^Revision$/]) await ui.press(shortcut);
  assert.deepEqual(ui.routes, ["/learn/hsk/listening", "/learn/characters", "/learn/placement", "/learn/quick-review", "/learn/revision"]);
});

test("Level and course shelves keep both practice routes; only the course promotes Character Lab", async t => {
  for (const route of ["learn/levels", "learn/books"]) {
    const ui = await library(t, route, { params: { track: "hsk-2" } });
    if (route === "learn/levels") {
      assert.match(ui.text(), /Train your ear with real-world Mandarin/);
      assert.match(ui.text(), /Open Listening Lab →[\s\S]*Begin with HSK 1:/);
      assert.ok(!ui.button(/^Listening$/));
      assert.ok(ui.all("mascot").some(m => m.compact && m.mood === "tip"));
    } else assert.doesNotMatch(ui.text(), /Open Listening Lab/);
    assert.equal(Boolean(ui.button(/Open Character Lab/)), route === "learn/books");
    await ui.press(route === "learn/levels" ? /HSK Listening Lab/ : /^Listening$/);
    await ui.press(route === "learn/levels" ? /^Character Lab$/ : /Open Character Lab/);
    assert.deepEqual(ui.routes, ["/learn/hsk/listening", route === "learn/levels"
      ? "/learn/characters" : { pathname: "/learn/characters", params: { level: "2" } }]);
  }
});

test("HSK levels opens on the resumed volume, even when vocabulary is the latest activity", async t => {
  const ui = await library(t, "learn/levels", { nextAction: vocabulary });
  assert.ok(ui.requests.includes("/api/mobile/bootstrap?track=hsk"));
  assert.ok(ui.button(/^Preview Mandario HSK 2, Last studied$/)?.accessible);
  await ui.press(/Review vocabulary/i);
  await ui.press(/Five-minute review/i);
  await ui.press(/OPEN HSK 2 BOOKSHELF/);
  assert.deepEqual(ui.routes, [
    { pathname: "/(tabs)/vocabulary", params: { due: "1", track: "hsk-2" } },
    { pathname: "/learn/quick-review", params: { track: "hsk" } },
    { pathname: "/learn/books", params: { track: "hsk-2", from: "levels" } },
  ]);
});

function markedCovers(ui) {
  return ui.all("button").filter(button => React.Children.toArray(button.children)
    .some(child => child.props?.children === "LAST STUDIED"));
}

test("the HSK 2 cover shows a zero-stamp visit on an older bootstrap without another request", async t => {
  const slug = "hsk2-routines-and-rest";
  const first = { ...lesson(slug, 1), title: "A day with room to breathe", chinese: "每天都有时间",
    pinyin: "měi tiān dōu yǒu shí jiān", minutes: 35, stepCount: 9 };
  const nextAction = { title: first.title, detail: "Mandario HSK 2 · Lesson 1 · 0 of 9 activities completed",
    action: "Continue lesson", href: "/learn/hsk2-routines-and-rest?activity=hsk2-l1-phonetics" };
  const ui = await library(t, "learn/books", {
    params: { track: "hsk-2" },
    courses: { tracks: [{ ...tracks[2], lessons: [first, lesson("other", 2)] }], progress: { [slug]: [] } },
    overview: { authenticated: true, previewMode: false, nextAction },
  });
  assert.deepEqual(ui.requests.sort(), ["/api/mobile/bootstrap?track=hsk-2", "/api/mobile/courses"]);
  assert.match(ui.text(), /LAST STUDIED MANDARIO · VOL 1 每天都有时间 .*A day with room to breathe 0\/9 STAMPS/);
  assert.deepEqual(markedCovers(ui).filter(cover => cover.accessible).map(cover => cover.accessibilityLabel),
    ["Preview A day with room to breathe, Last studied"]);
  assert.doesNotMatch(ui.text(), /YOUR STUDY TRAIL/);
  await ui.press(/START LESSON 1/);
  assert.deepEqual(ui.routes, [{ pathname: "/learn/[slug]", params: { slug, activity: "hsk2-l1-phonetics", from: "books" } }]);
});

test("HSK 1 books match the signed-in 12/108 trail, résumé, web syllabus and milestones on an unchanged API", async t => {
  const { units, title } = hskOne;
  const lessons = units.flatMap(u => u.lessons.map(({ number, slug, title, chinese, pinyin }) => ({
    number, slug, title, chinese, pinyin, stepCount: 9, minutes: 35, wordCount: 15, unitNumber: u.number, color: u.color,
  })));
  const [first, second] = lessons;
  const fields = editions["hsk-1"].lessons;
  const steps = fields[second.slug].stepIds;
  const progress = {
    [first.slug]: fields[first.slug].stepIds,
    [second.slug]: [...steps.slice(0, 3), steps[0], "retired-step"],
    "outside-track": ["other-lesson"],
  };
  const nextAction = { title: second.title, detail: title, action: "Continue lesson",
    href: "/learn/hsk1-people-and-places?activity=hsk1-l2-pattern" };
  const ui = await library(t, "learn/books", {
    params: { track: "hsk-1" }, overview: { authenticated: true, lastLessonSlug: second.slug, nextAction },
    courses: { tracks: [{ ...tracks[1], units, title, lessons }], progress },
  });
  assert.match(ui.text(), /YOUR STUDY TRAIL 12 of 108 stamps collected across 12 live chapters/);
  assert.match(ui.text(), /Table of Contents · Three Units/);
  assert.ok(ui.button(/^Preview People, places & belonging, Last studied$/));
  assert.ok(ui.button(/^Lesson 1: .*✓ Done$/));
  assert.match(ui.button(/^Lesson 2: .*3\/9$/).accessibilityHint, /是 \/ 不是, 吗 vs 呢/);
  assert.ok(ui.button(/^Lesson 12: .*Play ↗$/));
  await ui.press(/^Continue lesson 2: People, places & belonging/);
  await ui.press(/^Lesson 2: /);
  const resume = { pathname: "/learn/[slug]", params: { slug: second.slug, activity: "hsk1-l2-pattern", from: "books" } };
  assert.deepEqual(ui.routes, [resume, resume]);
  await ui.press(/^Unit 2 · L5–8$/);
  assert.equal(ui.button(/^Unit 2 · L5–8$/).accessibilityState.selected, true);
  assert.ok(!ui.button(/^Lesson 2: /) && ui.button(/^Lesson 5: /) && !ui.button(/^Lesson 12: /));
  assert.ok(!ui.button(/^Practice HSK 1 Flashcards/));
  await ui.press(/^All 12 Lessons$/);
  await ui.press(/^Practice HSK 1 Flashcards/);
  await ui.press(/^Take an HSK 1 Mock Paper/);
  assert.deepEqual(ui.routes.slice(2), [
    { pathname: "/(tabs)/vocabulary", params: { track: "hsk-1" } },
    { pathname: "/hsk-exams/[category]", params: { category: "level-1" } },
  ]);
  assert.deepEqual(ui.requests.sort(), ["/api/mobile/bootstrap?track=hsk-1", "/api/mobile/courses"]);
});

test("HSK 2 course tools and top links use native track-aware destinations", async t => {
  const ui = await library(t, "learn/books", { params: { track: "hsk-2" } });
  for (const label of [/^← All HSK Levels$/, /^All Course Books →$/, /^Vocabulary Studio$/, /^Practice Quizzes$/,
    /^HSK Mock Exams$/, /^Lesson revision books →$/, /^My Study Notes →$/]) await ui.press(label);
  assert.deepEqual(ui.routes, [
    "/learn/levels", "/(tabs)/learn", { pathname: "/(tabs)/vocabulary", params: { track: "hsk-2" } },
    { pathname: "/quizzes", params: { level: "2" } }, { pathname: "/(tabs)/exams", params: { level: "2" } },
    "/learn/revision", "/profile/notes",
  ]);
});

test("published units and metadata take precedence; no withdrawn lesson or arbitrary milestone route is exposed", async t => {
  const lessons = [lesson("hello", 1), { ...lesson("published", 3), unitNumber: 2 }];
  const units = [{ number: 1, phase: "Phase 1: Basics", title: "Begin" }, { number: 2, phase: "Phase 2: New", title: "Later" }];
  const props = { stepIds: ["a","b","c","d"], grammarFocus: ["Public pattern"], goals: [], questionCount: 3 };
  const roadmap = { lessons: { hello: props, published: props },
    syllabusEyebrow: "Updated syllabus", syllabusHeading: "Updated book", noteTitle: "New edition", noteBody: "2 lessons",
    milestones: { 2: { title: "Review", summary: "New", hskHref: "https://example.test", hskLinkLabel: "Unexpected route" } } };
  const ui = await library(t, "learn/books", {
    params: { track: "elementary-1", unit: "2" },
    courses: { tracks: [{ ...tracks[0], lessons, units, roadmap }], progress: { published: ["a","b","gone"] } },
  });
  assert.match(ui.text(), /Updated syllabus Updated book/);
  assert.equal(ui.button(/^Phase 2 · L3–3$/).accessibilityState.selected, true);
  assert.ok(!ui.button(/^Lesson 1: /));
  assert.match(ui.button(/^Lesson 3: .*2\/4$/).accessibilityHint, /Public pattern/);
  assert.ok(!ui.button(/Unexpected route/));
  await ui.press(/^All 2 Lessons$/);
  assert.ok(ui.button(/^Lesson 1: /) && !ui.button(/^Lesson 2: /));
});

test("the last studied badge sticks to the actual book, not its recommended successor or a new learner", async t => {
  const next = { ...courseAction, action: "Start next lesson" };
  const ui = await library(t, "learn/books", {
    params: { track: "hsk-2", unit: "1" },
    overview: { authenticated: true, lastLessonSlug: "first", courseAction: next, nextAction: vocabulary },
  });
  assert.ok(ui.button(/^Preview next$/));
  const marked = markedCovers(ui);
  assert.ok(marked.length > 0);
  assert.ok(marked.every(cover => !cover.accessible && cover.accessibilityLabel === "Preview first"));
  await ui.press(/CONTINUE LESSON 8/);
  assert.deepEqual(ui.routes[0].params, { slug: "next", activity: "tones", from: "books" });
  await act(async () => ui.client.setQueryData(["mobile-bootstrap", "track", "hsk-2"], {
    authenticated: true, lastLessonSlug: null, nextAction: { ...courseAction, action: "Start lesson", href: "/learn/first" },
  }));
  assert.equal(markedCovers(ui).length, 0);
});

test("Books, its shelf CTA, and quick review stay on the selected track and missing activity", async t => {
  const ui = await library(t, "learn/books", { params: { track: "hsk-2" } });
  assert.ok(ui.requests.includes("/api/mobile/bootstrap?track=hsk-2"));
  await ui.press(/CONTINUE LESSON 8/);
  await ui.press(/Five-minute review/i);
  await ui.press(/Character Lab/i);
  assert.deepEqual(ui.routes, [
    { pathname: "/learn/[slug]", params: { slug: "next", activity: "tones", from: "books" } },
    { pathname: "/learn/quick-review", params: { track: "hsk-2" } },
    { pathname: "/learn/characters", params: { level: "2" } },
  ]);
});

test("An out-of-scope recommendation cannot send an HSK 1 learner to a different track", async t => {
  const stale = await library(t, "learn/books", { params: { track: "hsk-1" } });
  assert.equal(markedCovers(stale).length, 0);
  assert.ok(!stale.button(/^Continue lesson/i), "Unexpected cross-track lesson link");
  await stale.press(/START LESSON 1/i);
  assert.deepEqual(stale.routes, [{ pathname: "/learn/[slug]", params: { slug: "one", from: "books" } }]);
  const review = await library(t, "learn/books", { params: { track: "hsk-1" }, nextAction: vocabulary });
  assert.ok(!review.button(/Review vocabulary/i), "Unexpected cross-track review link");
});

test("An in-progress listening episode on the same track survives native navigation", async t => {
  const ui = await library(t, "learn/books", { params: { track: "hsk-2" }, nextAction: {
    title: "Listen", detail: "HSK 2", action: "Continue listening", href: "/learn/hsk/listening?track=hsk-2&episode=6",
  } });
  await ui.press(/Continue listening/i);
  assert.deepEqual(ui.routes, [{ pathname: "/learn/hsk/listening", params: { track: "hsk-2", episode: "6" } }]);
});

test("Elementary uses a short, wrappable CTA while keeping the course and progress in its spoken label", async t => {
  const ui = await library(t, "(tabs)/learn", { width: 320 });
  assert.match(ui.text(), /Open bookshelf →/);
  assert.doesNotMatch(ui.text(), /Open Elementary Comprehensive I bookshelf/);
  const cta = ui.all("text").find(node => node.children?.[0] === "Open bookshelf");
  assert.equal(cta.numberOfLines, undefined);
  assert.notEqual(cta.allowFontScaling, false);
  assert.match(ui.text(), /Browse HSK 1–6 levels →/);
  await ui.press(/^Open Elementary Comprehensive I bookshelf, 30 of 30 lessons ready$/);
  assert.deepEqual(ui.routes, [{ pathname: "/learn/books", params: { track: "elementary-1", from: "library" } }]);
});

test("Cover turn navigates once at 550 ms, after a 500 ms hinge animation", async t => {
  const ui = await library(t, "(tabs)/learn", { reduced: false });
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const elementary = ui.button(/open elementary comprehensive I bookshelf/i);
  const hsk = ui.button(/browse HSK 1–6 levels/i);
  await act(async () => { elementary.onPress(); hsk.onPress(); });
  assert.ok(ui.timings.includes(2300), "one half of the 4.6s float");
  assert.ok(ui.timings.includes(500));
  await act(async () => t.mock.timers.tick(549));
  assert.equal(ui.routes.length, 0);
  await act(async () => t.mock.timers.tick(1));
  assert.deepEqual(ui.routes, [{ pathname: "/learn/books", params: { track: "elementary-1", from: "library" } }]);
});

test("the Learn dashboard link is between Continue Learning and the bookshelf and opens the shared route", async t => {
  const ui = await library(t, "(tabs)/learn");
  assert.match(ui.text(), /Continue Learning.*Learning Dashboard.*Choose your Mandarin bookshelf/i);
  await ui.press(/^Learning Dashboard/);
  assert.deepEqual(ui.routes, ["/learn/dashboard"]);
});


test("the Learn menu points to the shared dashboard and keeps account controls separate", async t => {
  globalThis.__DEV__ = false;
  const ui = await library(t, "(tabs)/learn", { actualMenu: true });
  await ui.press(/^Open menu$/);
  assert.match(ui.text(), /YOUR LEARNING Your progress Learning goal Review queue Study notes ACCOUNT Profile Account settings/);
  const menuDashboard = ui.all("button").find(button => button.accessibilityLabel === "Learning Dashboard" && !button.children[0]?.props?.children);
  assert.ok(menuDashboard);
  await act(async () => menuDashboard.onPress());
  assert.deepEqual(ui.routes, ["/learn/dashboard"]);
  assert.ok(!ui.button(/^Close menu$/));
});

test("books has one status for both cold reads, keeps review active and releases to the lesson shelf", async t => {
  const courses = Promise.withResolvers();
  const overview = Promise.withResolvers();
  const ui = await library(t, "learn/books", { params: { track: "hsk-2" }, courses: courses.promise, overview: overview.promise });
  const statuses = () => ui.all("view").filter(view => view.accessibilityState?.busy).map(v => v.accessibilityLabel);
  assert.deepEqual(statuses(), ["Loading lessons"]);
  assert.equal(ui.all("menu").length, 1);
  assert.ok(ui.button(/All HSK Levels/));
  assert.ok(ui.button(/Five-minute review/));
  await act(async () => courses.resolve({ tracks, progress: {} }));
  assert.deepEqual(statuses(), ["Loading your progress"]);
  assert.ok(ui.button(/^Preview first$/));
  await act(async () => overview.resolve({ authenticated: true, nextAction: courseAction }));
  assert.deepEqual(statuses(), []);
  assert.ok(ui.button(/Continue lesson/));
});

test("course chooser and HSK levels stay browsable while Continue Learning loads", async t => {
  for (const [route, target] of [["(tabs)/learn", /Browse HSK 1–6 levels/], ["learn/levels", /OPEN HSK 1 BOOKSHELF/]]) {
    const overview = Promise.withResolvers();
    const ui = await library(t, route, { overview: overview.promise });
    assert.ok(ui.button(target));
    assert.ok(ui.all("view").some(v => v.accessibilityState?.busy && v.accessibilityLabel === "Loading your progress"));
    await act(async () => overview.reject(new Error("offline")));
    assert.ok(ui.button(/Couldn’t load your progress. Try again/));
    assert.ok(ui.button(target));
    assert.ok(!ui.all("view").some(v => v.accessibilityState?.busy));
  }
});

test("Review lessons for HSK 6 Unit 10 opens the correct shelf and filters the syllabus despite an earlier resume", async t => {
  const { default: { units, title } } = await import("../../content/course/hsk-6/manifest.json", { with: { type: "json" } });
  const lessons = units.flatMap(u => u.lessons.map(item => ({
    ...item, unitNumber: u.number, color: u.color, minutes: 35, wordCount: 20, stepCount: 9,
  })));
  const action = { title: lessons[0].title, detail: title, action: "Continue lesson", href: "/learn/" + lessons[0].slug };
  const destination = courseRoutes.courseLibraryDestination("hsk-6", "10");
  assert.deepEqual(destination, { pathname: "/learn/books", params: { track: "hsk-6", unit: "10" } });
  const ui = await library(t, "learn/books", {
    params: destination.params, overview: { authenticated: true, lastLessonSlug: lessons[0].slug, nextAction: action, courseAction: action },
    courses: { tracks: [{ id: "hsk-6", title, units, lessons, totalLessons: 40, lessonCount: 40 }], progress: {} },
  });
  assert.equal(ui.button(/^Unit 10 · L37–40$/).accessibilityState.selected, true);
  assert.ok(ui.button(/^Lesson 37: /) && ui.button(/^Lesson 40: /) && !ui.button(/^Lesson 36: /));
  assert.ok(ui.button(/^Preview Reconstructing a chronology$/)?.accessible);
  await ui.press(/^START LESSON 37/);
  assert.deepEqual(ui.routes, [{ pathname: "/learn/[slug]", params: { slug: lessons[36].slug, from: "books" } }]);
});

test("Elementary workbook review isolates Unit 6 on the shelf and syllabus without updating lesson progress", async t => {
  const { default: { units } } = await import("../../content/course/elementary-1/manifest.json", { with: { type: "json" } });
  const lessons = units.flatMap(u => u.lessons.map(item => ({
    ...item, unitNumber: u.number, color: u.color, minutes: 25, wordCount: 16, stepCount: 9,
  })));
  const courses = { tracks: [{ ...tracks[0], units, lessons }], progress: {} };
  const action = { title: lessons[0].title, action: "Continue lesson", href: "/learn/" + lessons[0].slug };
  const overview = { authenticated: true, lastLessonSlug: lessons[0].slug, nextAction: action, courseAction: action };
  const destination = courseRoutes.courseLibraryDestination("elementary-1", "6");
  assert.deepEqual(destination, { pathname: "/learn/books", params: { track: "elementary-1", unit: "6" } });
  const ui = await library(t, "learn/books", { params: destination.params, courses, overview });
  assert.equal(ui.button(/^UNIT 6 · L26–30$/).accessibilityState.selected, true);
  assert.ok(ui.button(/^Preview Holidays are coming$/)?.accessible);
  assert.equal(ui.button(/^Unit 6 · L26–30$/).accessibilityState.selected, true);
  assert.deepEqual(ui.all("button").flatMap(b => {
    const match = /^Lesson (\d+): /.exec(b.accessibilityLabel);
    return match ? [Number(match[1])] : [];
  }), [26, 27, 28, 29, 30]);
  assert.deepEqual(ui.requests.sort(), ["/api/mobile/bootstrap?track=elementary-1", "/api/mobile/courses"]);
  assert.deepEqual(ui.routes, []);
  await ui.press(/^Unit 1 · L1–5$/);
  assert.ok(ui.button(/^Lesson 1: /) && !ui.button(/^Lesson 6: /));
  await ui.press(/^All 30 Lessons$/);
  assert.ok(ui.button(/^Lesson 1: /) && ui.button(/^Lesson 30: /));

  const plain = await library(t, "learn/books", { params: { track: "elementary-1" }, courses, overview });
  assert.equal(plain.button(/^Phase 1 · L1–10$/).accessibilityState.selected, true);
  assert.ok(plain.button(/^Lesson 1: /) && plain.button(/^Lesson 10: /) && !plain.button(/^Lesson 11: /));
  await plain.press(/^Practice Quizzes$/);
  assert.deepEqual(plain.routes, [{ pathname: "/quizzes", params: { track: "elementary-1" } }]);
});
