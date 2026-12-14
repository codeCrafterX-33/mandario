import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import * as quiz from "../../lib/vocabulary-quiz.ts";
import * as typing from "../../lib/pinyin-typing.ts";
import * as savedWords from "../src/features/vocabulary/savedWords.ts";

const native = (params = {}, push = () => {}) => ({
  "@react-native-async-storage/async-storage": { getAllKeys: async () => [], setItem: async () => {}, removeItem: async () => {} },
  "@/features/vocabulary/savedWords": savedWords,
  "../../../lib/vocabulary-quiz": quiz,
  "../../../lib/pinyin-typing": typing,
  "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({ push, back() {} }) },
  "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
  "lucide-react-native": { Volume2: () => null, Bookmark: () => null, Trash2: () => null, Plus: () => null, ArrowUpRight: () => null, BookOpen: () => null },
  "react-native-svg": { __esModule: true, default: () => null, Defs: () => null, LinearGradient: () => null, Rect: () => null, Stop: () => null },
  "expo-haptics": {
    notificationAsync: async () => {}, selectionAsync: async () => {},
    NotificationFeedbackType: { Success: "ok", Warning: "warn" },
  },
  "react-native-reanimated": {
    useReducedMotion: () => true,
    default: { View: ({ children }) => children }, __esModule: true, useSharedValue: value => ({ value }),
    useAnimatedStyle: () => ({}), interpolate: () => 0, withSpring: v => v,
  },
  "@/components/LaoshiMessage": { LaoshiMessage: () => null },
  "@/features/learn/RevisionBookShell": { RevisionBookShell: () => null },
  "@/features/profile/NoteLessonPicker": { NoteLessonPicker: () => null },
});

test("goal editor starts from the saved goal and keeps the date when only the track changes", async t => {
  let learningGoal = { trackId: "hsk-5", targetDate: "2028-02-29" };
  const writes = [];
  const ui = await screen(t, "profile/goal", async (url, options) => {
    if (options.method === "PUT") {
      writes.push(options.body);
      learningGoal = options.body;
      return { saved: true, learningGoal };
    }
    assert.equal(url, "/api/mobile/profile");
    return { learningGoal };
  }, native());
  assert.equal(ui.button(/February 29, 2028/).accessibilityState.selected, true);
  assert.equal(ui.button(/^HSK 5$/).accessibilityState.selected, true);
  await ui.press(/^HSK 4$/);
  await ui.press(/Save goal/);
  assert.deepEqual(writes, [{ trackId: "hsk-4", targetDate: "2028-02-29" }]);
  assert.match(ui.text(), /goal is saved/i);
  await ui.press(/Next month/);
  await ui.press(/March 1, 2028/);
  assert.equal(ui.button(/March 1, 2028/).accessibilityState.selected, true);
  await ui.press(/Save goal/);
  assert.deepEqual(writes[1], { trackId: "hsk-4", targetDate: "2028-03-01" });
  await ui.press(/Previous month/);
  assert.ok(ui.button(/February 29, 2028/));
  await ui.press(/Clear date/);
  assert.doesNotMatch(ui.text(), /goal is saved/i);
  await ui.press(/Save goal/);
  assert.deepEqual(writes[2], { trackId: "hsk-4", targetDate: null });
});

test("a failed goal read cannot overwrite the account with defaults", async t => {
  const ui = await screen(t, "profile/goal", async () => { throw new Error("offline"); }, native());
  assert.ok(!ui.button(/Save goal/));
  assert.ok(ui.button(/Try again/i));
});

test("signed-in Learn dashboard does not show zero exams from a preview fallback when the profile is unavailable", async t => {
  let online = false;
  const ui = await screen(t, "learn/dashboard", async url => {
    if (url === "/api/mobile/profile") {
      if (!online) throw new Error("unavailable");
      return { metrics: { completedExams: 4, masteredWords: 2, activeAttempts: 0 }, recentAttempts: [] };
    }
    return { authenticated: false, previewMode: true, stats: { completedExams: 0, activeAttempts: 0 } };
  }, {
    ...native(),
    "@/components/DashboardHeader": { DashboardHeader: () => null },
    "@/components/LaoshiSpeechBubble": { LaoshiSpeechBubble: () => null },
  });
  assert.doesNotMatch(ui.text(), /0 Completed exams/);
  online = true;
  await ui.press(/Try again/i);
  assert.match(ui.text(), /4 Completed exams/);
});

test("Learning Progress displays signed-in lesson totals alongside exam history", async t => {
  const ui = await screen(t, "profile/progress", async url => url === "/api/mobile/bootstrap"
    ? { authenticated: true, previewMode: false, stats: { completedLessons: 3 } }
    : { page: 1, pages: 1, attempts: [] }, native());
  assert.match(ui.text(), /3 lessons completed/i);
  assert.match(ui.text(), /No attempts/);
});

const result = {
  id: "a1", slug: "hsk-4-practice", title: "Mock", percentage: 33.33,
  practicePoints: 120, isPassed: true, retryAvailable: true,
  review: {
    percentage: 33.33, correctCount: 2, incorrectCount: 4, unansweredCount: 0, reviewCount: 0,
    sections: [{ section: "LISTENING", total: 1, correct: 1, percentage: 100 },
      { section: "READING", total: 5, correct: 1, percentage: 20 }], questions: [],
  },
};
test("Results uses server practice points and opens the exact paper's retake briefing", async t => {
  const pushed = [];
  const ui = await screen(t, "results/[attemptId]", async () => ({ result }),
    native({ attemptId: "a1" }, path => pushed.push(path)));
  assert.match(ui.text(), /120 \/ 200/);
  assert.match(ui.text(), /Practice pass/);
  assert.match(ui.text(), /20 \/ 100/);
  assert.doesNotMatch(ui.text(), /33%/);
  await ui.press(/Practice missed/);
  await ui.press(/Retake exam/i);
  assert.deepEqual(pushed, [
    { pathname: "/profile/review/retry", params: { attemptId: "a1" } },
    { pathname: "/exam/[slug]/start", params: { slug: result.slug } },
  ]);
});

test("Results never treats self-reviewed writing as failed or awards a paper pass", async t => {
  const ui = await screen(t, "results/[attemptId]", async () => ({ result: {
    ...result, retryAvailable: false, practicePoints: null, isPassed: null, percentage: 100,
    reviewedQuestionIds: ["q1"],
    review: {
      ...result.review, percentage: 100, objectiveCount: 1, reviewCount: 1,
      sections: [{ section: "WRITING", total: 1, correct: 0, percentage: 0, reviewCount: 1 }],
      questions: [{ databaseId: "q1", id: 1, section: "WRITING", status: "review", options: [], question: "作文" }],
    },
  } }), native({ attemptId: "a1" }));
  assert.match(ui.text(), /Objective score/i);
  assert.match(ui.text(), /Writing reviewed/);
  assert.match(ui.text(), /Self-review/i);
  assert.doesNotMatch(ui.text(), /Passed|Needs review|0 \/ 1|Practice missed/i);
});

const card = id => ({ id: String(id), hanzi: "glyph" + id, pinyin: "tone", english: "word" + id, hskLevel: 1,
  progress: { masteryLevel: 1, nextReviewAt: "2020-01-01T00:00:00Z" } });
const deck = (...ids) => ({ items: ids.map(card), savedWords: [], previewMode: false });
const receipt = { progress: { masteryLevel: 2, nextReviewAt: "2090-01-01T00:00:00Z" } };

test("missing session tokens do not silently advance a signed-in learner, while guests practise without writes", async t => {
  let posts = 0;
  const setup = isSignedIn => screen(t, "(tabs)/vocabulary", async (url, opts) => {
    if (opts.method === "POST") posts++;
    return deck(1, 2);
  }, { ...native(), "@/auth/AuthProvider": {
    useMandarioAuth: () => ({ isSignedIn, userId: isSignedIn ? "learner" : null, getToken: async () => null }),
  } });
  const signed = await setup(true);
  await signed.press(/^Got it$/);
  assert.match(signed.text(), /glyph1/);
  assert.match(signed.text(), /sign in/i);
  const guest = await setup(false);
  await guest.press(/^Got it$/);
  assert.match(guest.text(), /glyph2/);
  assert.match(guest.text(), /sign in/i);
  assert.equal(posts, 0);
});

test("bookmarks require a positive server receipt and invalidate the shared Word Bank", async t => {
  let writes = 0;
  const ui = await screen(t, "(tabs)/vocabulary", async (url, opts) => {
    if (opts.method === "POST") return { synced: ++writes > 1 };
    return deck(1);
  }, native());
  ui.client.setQueryData(["mobile-word-bank"], deck());
  const toggle = () => ui.all("button").find(b => b.accessibilityLabel === "Save glyph1");
  await act(async () => toggle().onPress());
  assert.match(ui.text(), /couldn.t confirm/i);
  await act(async () => toggle().onPress());
  assert.equal(ui.client.getQueryState(["mobile-word-bank"]).isInvalidated, true);
  assert.equal(writes, 2);
});

test("Due only ratings wait for confirmation and the next card isn't skipped when the first drops out", async t => {
  let ids = [1, 2, 3];
  let release;
  const ui = await screen(t, "(tabs)/vocabulary", async (url, opts) => {
    if (opts.method === "POST") {
      await new Promise(resolve => { release = resolve; });
      ids = ids.slice(1);
      return { ...receipt, operationId: opts.body.operationId };
    }
    return deck(...ids);
  }, native());
  await ui.press(/^Due$/);
  await act(async () => { ui.button(/^Got it$/).onPress(); });
  assert.match(ui.text(), /glyph1/);
  assert.ok(!ui.button(/^Got it$/));
  await act(async () => release());
  assert.match(ui.all("view").find(v => v.onAccessibilityTap && v.accessibilityState.selected).accessibilityLabel, /^glyph2,/);
});

test("a lost vocabulary response retries the same account-bound operation and verifies the receipt", async t => {
  const posts = [];
  const ui = await screen(t, "(tabs)/vocabulary", async (url, opts) => {
    if (opts.method !== "POST") return deck(1, 2);
    posts.push(opts.body);
    if (posts.length === 1) throw new Error("response lost");
    return { ...receipt, operationId: posts.length === 2 ? "wrong" : opts.body.operationId };
  }, native());
  await ui.press(/^Got it$/);
  assert.match(ui.text(), /glyph1/);
  await ui.press(/Retry saving your last answer/i);
  assert.ok(!ui.button(/^Got it$/));
  await ui.press(/Retry saving your last answer/i);
  assert.equal(posts.length, 3);
  assert.equal(posts[0].expectedUserId, "learner");
  assert.deepEqual(posts[0], posts[1]);
  assert.deepEqual(posts[1], posts[2]);
  assert.match(ui.text(), /glyph2/);
});

test("a confirmed due rating whose refresh fails only reloads the deck and does not record a second rating", async t => {
  let posts = 0;
  let available = false;
  const ui = await screen(t, "(tabs)/vocabulary", async (url, opts) => {
    if (opts.method === "POST") { posts++; return { ...receipt, operationId: opts.body.operationId }; }
    if (!posts) return deck(1, 2);
    if (!available) throw new Error("offline");
    return deck(2);
  }, native({ due: "1" }));
  await ui.press(/^Got it$/);
  assert.match(ui.text(), /progress saved/i);
  assert.ok(!ui.button(/^Got it$/));
  assert.doesNotMatch(ui.text(), /No due cards/);
  available = true;
  await ui.press(/Try again/i);
  assert.match(ui.text(), /glyph2/);
  assert.equal(posts, 1);
});

test("a blank vocabulary response does not claim the learner is caught up", async t => {
  const ui = await screen(t, "(tabs)/vocabulary", async () => null, native({ due: "1" }));
  assert.doesNotMatch(ui.text(), /No due cards/);
  assert.ok(ui.button(/Try again/i));
});

test("a due deep link keeps its track and does not present a preview or error as an empty queue", async t => {
  const calls = [];
  const ui = await screen(t, "(tabs)/vocabulary", async url => {
    calls.push(url);
    if (calls.length === 1) throw new Error("offline");
    return { ...deck(), previewMode: calls.length === 2 };
  }, native({ due: "1", track: "hsk-5" }));
  assert.match(calls[0], /due=1/);
  assert.match(calls[0], /track=hsk-5/);
  assert.doesNotMatch(ui.text(), /No due cards/);
  await ui.press(/Try again/i);
  assert.doesNotMatch(ui.text(), /No due cards/);
  await ui.press(/Try again/i);
  assert.match(ui.text(), /No due cards/);
});

test("Word Bank distinguishes error, preview, search and failed removal from a genuinely empty collection", async t => {
  const word = { hanzi: "好", pinyin: "hǎo", meaning: "good" };
  let reads = 0;
  const ui = await screen(t, "vocabulary/word-bank", async (url, opts) => {
    if (opts.method === "POST") throw new Error("offline");
    reads++;
    if (reads === 1) throw new Error("offline");
    return { ...deck(), previewMode: reads === 2, savedWords: reads === 2 ? [] : [word] };
  }, native());
  assert.doesNotMatch(ui.text(), /0 saved words|Bookmark words/);
  await ui.press(/Try again/i);
  assert.doesNotMatch(ui.text(), /0 saved words|Bookmark words/);
  await ui.press(/Try again/i);
  await act(async () => ui.all("button").find(b => b.accessibilityLabel === "Remove 好").onPress());
  assert.match(ui.text(), /couldn.t remove|couldn.t confirm/i);
  assert.match(ui.text(), /hǎo/);
  await act(async () => ui.all("input")[0].onChangeText("xyz"));
  assert.match(ui.text(), /No matching words/i);
  assert.doesNotMatch(ui.text(), /0 saved words|Bookmark words/);
});

test("Vocabulary Progress counts only practised words, including misses, not the whole catalogue", async t => {
  const ui = await screen(t, "vocabulary/progress", async () => ({
    ...deck(), items: [{ ...card(1), progress: null }, { ...card(2), progress: { masteryLevel: 0 } }, card(3)],
  }), native());
  assert.match(ui.text(), /2 tracked words/);
  assert.doesNotMatch(ui.text(), /New \/ Unseen/);
});

test("a conflicting note draft keeps its text, refreshes and lets the learner compare before resaving", async t => {
  let reads = 0;
  const revisions = [];
  const note = { id: "n", title: "Seed", content: "Original", revision: 1, lessonSlug: null };
  const ui = await screen(t, "profile/notes/[noteId]", async (url, opts) => {
    if (opts.method === "PATCH") {
      revisions.push(opts.body.note.revision);
      if (opts.body.note.revision === 1) throw Object.assign(new Error("Changed elsewhere"), { status: 409 });
      return { saved: true };
    }
    reads++;
    return { notes: [reads === 1 ? note : { ...note, content: "Updated elsewhere", revision: 2 }] };
  }, {
    ...native({ noteId: "n" }),
    "@react-native-async-storage/async-storage": { getItem: async () => null, setItem: async () => {}, removeItem: async () => {} },
  });
  await ui.press(/^Edit$/);
  const content = () => ui.all("input").find(inp => inp.accessibilityLabel === "Note content");
  await act(async () => content().onChangeText("Draft"));
  await ui.press(/Save changes/);
  assert.equal(content().value, "Draft");
  assert.match(ui.text(), /Updated elsewhere/);
  assert.ok(ui.button(/Use saved version/));
  assert.ok(!ui.button(/Save changes/));
  await ui.press(/Keep my draft/i);
  await ui.press(/Save changes/);
  assert.deepEqual(revisions, [1, 2]);
});

test("a deleted note can be saved as a separate copy after a failed conflict refresh", async t => {
  let reads = 0;
  let cleared = false;
  const creates = [];
  const note = { id: "gone", title: "Title", content: "Original", revision: 3, lessonSlug: null };
  const ui = await screen(t, "profile/notes/[noteId]", async (url, opts) => {
    if (opts.method === "PATCH") throw Object.assign(new Error("Changed elsewhere"), { status: 409 });
    if (opts.method === "POST") { creates.push(opts.body.note); return { saved: true }; }
    reads++;
    if (reads === 2) throw new Error("offline");
    return { notes: reads === 1 ? [note] : [] };
  }, {
    ...native({ noteId: note.id }),
    "@react-native-async-storage/async-storage": {
      getItem: async () => null, setItem: async () => {}, removeItem: async () => { cleared = true; },
    },
  });
  await ui.press(/^Edit$/);
  await act(async () => ui.all("input").find(input => input.accessibilityLabel === "Note content").onChangeText("My draft"));
  await ui.press(/Save changes/);
  assert.ok(!ui.button(/Save changes/));
  await ui.press(/Check saved version/i);
  assert.match(ui.text(), /removed/i);
  assert.equal(cleared, false);
  await ui.press(/Save as a copy/i);
  assert.equal(creates[0].content, "My draft");
  assert.notEqual(creates[0].id, note.id);
  assert.equal(cleared, true);
});

test("cached results authorize protected pictures without fetching the report again", async t => {
  const question = { id: 1, databaseId: "q", section: "READING", status: "correct", options: ["A"],
    presentation: { imageUrl: "/api/exam-media/sample/picture.jpg" } };
  const cached = { result: { ...result, review: { ...result.review, questions: [question] } } };
  const ui = await screen(t, "results/[attemptId]", () => assert.fail("Already cached"), {
    ...native({ attemptId: "a1" }),
    "@tanstack/react-query": { useQuery: () => ({ data: cached }), useQueryClient: () => ({}) },
  });
  assert.equal(ui.all("image").find(image => image.source.uri?.endsWith("picture.jpg")).source.headers.Authorization, "Bearer session-test");
});


test("opening a remotely deleted note restores its local draft as a copy", async t => {
  let created;
  const ui = await screen(t, "profile/notes/[noteId]", async (_url, opts) => {
    if (opts.method === "POST") { created = opts.body.note; return { saved: true }; }
    return { notes: [] };
  }, {
    ...native({ noteId: "removed" }),
    "@react-native-async-storage/async-storage": {
      getItem: async () => JSON.stringify({ title: "Draft", content: "My notes", revision: 4, lessonSlug: "water" }),
      removeItem: async () => {},
    },
  });
  assert.equal(ui.all("input").find(input => input.accessibilityLabel === "Note content").value, "My notes");
  await ui.press(/Save as a copy/);
  assert.equal(created.content, "My notes");
  assert.equal(created.lessonSlug, "water");
  assert.notEqual(created.id, "removed");
});

test("email sign-in continues to an authenticator challenge and activates the verified session", async t => {
  let activated;
  const second = { status: "needs_second_factor", supportedSecondFactors: [{ strategy: "totp" }],
    attemptSecondFactor: async input => { assert.deepEqual(input, { strategy: "totp", code: "222222" }); return { status: "complete", createdSessionId: "verified" }; } };
  const ui = await screen(t, "(auth)/sign-in", async () => {}, {
    ...native(),
    "react-native-safe-area-context": { SafeAreaProvider: ({ children }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
    "react-native": { KeyboardAvoidingView: ({ children }) => children, Platform: { OS: "ios" } },
    "expo-router": { useLocalSearchParams: () => ({}), useRouter: () => ({ replace() {} }) },
    "@/auth/nativeReturnPath": { nativeReturnPath: value => value },
    "@/auth/googleSignIn": await import("../src/auth/googleSignIn.ts"),
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ isConfigured: true }) },
    "@clerk/clerk-expo": { useSSO: () => ({}), useSignIn: () => ({
      isLoaded: true, setActive: async data => { activated = data.session; },
      signIn: { create: async () => ({ attemptFirstFactor: async () => second }) },
    }) },
  });
  const fill = async (label, value) => act(async () => ui.all("input").find(input => input.accessibilityLabel === label).onChangeText(value));
  await ui.press(/Email me a sign-in code/);
  assert.match(ui.text(), /Enter your email address first/);
  assert.equal(ui.all("input")[1].secureTextEntry, true);
  await act(async () => ui.all("button").find(b => b.accessibilityLabel === "Show password").onPress());
  assert.equal(ui.all("input")[1].secureTextEntry, false);
  await fill("Email or username", "learner@example.test");
  await ui.press(/Email me a sign-in code/);
  await fill("Email verification code", "111111");
  await ui.press(/Verify & sign in/);
  assert.equal(ui.all("input")[0].value, "");
  await fill("Authenticator code", "222222");
  await ui.press(/Verify & sign in/);
  assert.equal(activated, "verified");
});

test("new goals require a path and only Mandario HSK asks for a level", async t => {
  const writes = [];
  const ui = await screen(t, "profile/goal", async (_, options) => {
    if (!options.method) return { learningGoal: null };
    writes.push(options.body);
    return { saved: true, learningGoal: options.body };
  }, native());
  assert.ok(!ui.button(/^HSK 1$/));
  assert.ok(!ui.button(/Save goal/));
  await ui.press(/^Mandario HSK$/);
  assert.ok(!ui.button(/Save goal/));
  for (let i = 1; i <= 6; i++) assert.ok(ui.button(new RegExp("^HSK " + i + "$")));
  await ui.press(/^HSK 3$/);
  await ui.press(/^Elementary Comprehensive I$/);
  assert.ok(!ui.button(/^HSK 3$/));
  await ui.press(/^Mandario HSK$/);
  assert.equal(ui.button(/^HSK 3$/).accessibilityState.selected, true);
  await ui.press(/^Elementary Comprehensive I$/);
  await ui.press(/Save goal/);
  assert.deepEqual(writes, [{trackId:"elementary-1",targetDate:null}]);
});
