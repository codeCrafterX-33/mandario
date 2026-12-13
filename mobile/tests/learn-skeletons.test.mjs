import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { act, useState } from "react";
import * as nativePaths from "../src/auth/nativeReturnPath.ts";
import * as resume from "../src/features/learn/lessonResume.ts";
import { screen } from "./study-screen-host.mjs";

const lesson = { ...JSON.parse(readFileSync(new URL("../../content/course/hsk-1/lessons/lesson-02.json", import.meta.url), "utf8")), trackId: "hsk-1" };
const params = { slug: lesson.slug, from: "books", activity: "hsk1-l2-pattern" };
const none = () => null;
const busy = ui => ui.all("view").filter(v => v.accessibilityState?.busy);
function checkSkeleton(ui, label) {
  assert.deepEqual(busy(ui).map(v => v.accessibilityLabel), [label]);
  const [status] = busy(ui);
  assert.equal(status.accessible, true);
  assert.equal(status.accessibilityRole, "progressbar");
  assert.equal(status.accessibilityLiveRegion, "polite");
  assert.equal(status.pointerEvents, "none");
  assert.equal(status.children.props.accessibilityElementsHidden, true);
  assert.equal(status.children.props.importantForAccessibility, "no-hide-descendants");
}

// Use the actual auth guard, Expo route, query cache, reading state and picker.
async function mountLesson(t, getLesson, session = { isLoaded: true, isConfigured: true, userId: "learner" }) {
  const navigation = [], reads = [], stamps = [];
  let setAuth;
  const auth = { useMandarioAuth() {
    const [value, update] = useState(session);
    setAuth = update;
    return { ...value, getToken: async () => "test" };
  } };
  const ui = await screen(t, "learn/[slug]", async (url, options) => {
    if (url === "/api/learn/progress") {
      if (options.body.type === "step") stamps.push(options.body);
      return { synced: true };
    }
    assert.equal(url, "/api/mobile/courses/" + lesson.slug);
    reads.push(url);
    return getLesson();
  }, {
    "expo-router": {
      useLocalSearchParams: () => params, usePathname: () => "/learn/" + lesson.slug,
      useRouter: () => ({ canGoBack: () => true, back: () => navigation.push("back") }),
      Redirect: ({ href }) => { navigation.push(href); return null; },
    },
    "@/components/usePreviousPage": { usePreviousPage: () => ({ label: "Mandario HSK 1", goBack: () => navigation.push("back") }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 47, bottom: 20 }) },
    "@react-native-async-storage/async-storage": { getItem: async () => null, setItem: async () => {} },
    "./nativeReturnPath": nativePaths, "./AuthProvider": auth, "@/auth/AuthProvider": auth,
    "@/features/learn/lessonResume": resume, "@/features/learn/LessonStepView": { LessonStepView: none },
  }, { "@/auth/withLearningAccess": "../src/auth/withLearningAccess.tsx" });
  return { ...ui, navigation, reads, stamps, updateAuth: next => act(async () => setAuth(next)) };
}

test("auth check shows no learner details or lesson requests, then redirects with the same activity", async t => {
  const ui = await mountLesson(t, () => assert.fail("protected content requested"), {
    isLoaded: false, isConfigured: true, userId: "previous-owner",
  });
  checkSkeleton(ui, "Checking your account");
  assert.equal(ui.text(), "");
  assert.deepEqual(ui.reads, []);
  assert.deepEqual(ui.navigation, []);
  await ui.updateAuth({ isLoaded: true, isConfigured: true, userId: null });
  assert.deepEqual(ui.navigation, [{ pathname: "/(auth)/sign-in", params: { returnTo: "/learn/" + lesson.slug + "?activity=" + params.activity } }]);
  assert.deepEqual(ui.reads, []);
  assert.equal(busy(ui).length, 0);
});

test("HSK 1 keeps Back and menu through initial load, failure and retry; stale refresh never obscures a lesson", async t => {
  let pending = Promise.withResolvers();
  const ui = await mountLesson(t, () => pending.promise);
  checkSkeleton(ui, "Loading lesson");
  assert.doesNotMatch(ui.text(), /Loading lesson|stamps|Collect|Try again/i);
  assert.equal(ui.all("menu").length, 1);
  assert.equal(ui.all("button").length, 1, "only the contextual Back link is interactive besides the menu");
  await ui.press(/^Mandario HSK 1$/);
  assert.deepEqual(ui.navigation, ["back"]);
  await act(async () => pending.reject(new Error("offline")));
  assert.equal(busy(ui).length, 0);
  assert.match(ui.text(), /Lesson unavailable/);
  pending = Promise.withResolvers();
  await ui.press(/^Try again$/);
  checkSkeleton(ui, "Loading lesson");
  assert.equal(ui.reads.length, 2);
  await act(async () => pending.resolve({ lesson, savedWords: [], completedSteps: lesson.steps.slice(0, 3).map(step => step.id) }));
  assert.equal(busy(ui).length, 0);
  assert.ok(ui.button(/^Activity 4 of 9 · Describe who people are$/));
  assert.equal(ui.all("menu").length, 1);
  assert.ok(ui.all("view").some(v => v.accessibilityLabel === "3 of 9 stamps"));
  pending = Promise.withResolvers();
  await act(async () => { void ui.client.invalidateQueries({ queryKey: ["mobile-lesson"] }); });
  assert.equal(ui.reads.length, 3);
  assert.equal(busy(ui).length, 0);
  assert.ok(ui.button(/^Lesson revision/));
  await act(async () => pending.reject(new Error("offline")));
  assert.equal(busy(ui).length, 0);
  assert.ok(ui.button(/^Activity 4 of 9/));
  assert.deepEqual(ui.stamps, []);
});

const router = { useLocalSearchParams: () => ({}), useRouter: () => ({}) };
for (const [route, slug, label, empty] of [
  ["learn/revision/index", undefined, "Loading revision library", /No revision books/],
  ["learn/revision/[slug]", "hsk", "Loading revision volumes", /No revision volumes/],
  ["learn/revision/[slug]/[level]", "hsk", "Loading revision notebooks", /notebooks are unavailable/],
  ["learn/revision/[slug]", lesson.slug, "Loading revision book", /This revision book couldn’t load/],
]) {
  test(label + ": only while pending, network failure can retry, no infinite skeleton for missing content", async t => {
    let pending = Promise.withResolvers();
    const ui = await screen(t, route, async url => {
      if (slug === lesson.slug && url === "/api/mobile/revision") return { series: [] };
      return pending.promise;
    }, {
      "expo-router": { ...router, useLocalSearchParams: () => ({ slug, level: "hsk-1" }) },
      "@/features/learn/BookShelfHero": { BookShelfHero: none },
      "@/features/learn/RevisionReader": { RevisionReader: none },
      "@/features/learn/RevisionWebReader": { RevisionWebReader: none },
    });
    checkSkeleton(ui, label);
    await act(async () => pending.reject(new Error("offline")));
    assert.equal(busy(ui).length, 0);
    pending = Promise.withResolvers();
    await ui.press(/Try again/);
    checkSkeleton(ui, label);
    await act(async () => pending.resolve({ series: [] }));
    assert.equal(busy(ui).length, 0);
    assert.match(ui.text(), empty);
  });
}

for (const [route, label] of [
  ["learn/quick-review", "Loading your review queue"],
  ["learn/placement", "Loading placement check"],
  ["learn/characters", "Loading characters"],
  ["learn/listening", "Loading listening episodes"],
  ["learn/dashboard", "Loading your saved progress"],
]) {
  test(label + ": render one status, replace with local retry on failure", async t => {
    const wait = Promise.withResolvers();
    const ui = await screen(t, route, async () => wait.promise, {
      "expo-router": router, "react-native-svg": {}, "expo-audio": {},
      "@react-native-async-storage/async-storage": {},
      "@/features/listening/draft": {}, "@/features/listening/playback": {},
      "@/features/listening/LocalRecorder": {}, "@/features/vocabulary/savedWords": {},
      "@/components/DashboardHeader": { DashboardHeader: none },
      "@/components/LaoshiSpeechBubble": { LaoshiSpeechBubble: none },
    });
    checkSkeleton(ui, label);
    await act(async () => wait.reject(new Error("offline")));
    assert.equal(busy(ui).length, 0);
    assert.ok(ui.button(/Try again/));
  });
}
