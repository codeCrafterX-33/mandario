import assert from "node:assert/strict";
import { test } from "node:test";
import { act } from "react";
import { screen as render } from "./study-screen-host.mjs";

const screen = (t, route, api, overrides) => render(t, route, api, overrides,
  route.startsWith("profile/notes/") ? {
    "@/features/profile/NoteLessonPicker": "../src/features/profile/NoteLessonPicker.tsx",
  } : {});

const native = (params = {}, push = () => {}) => ({
  "expo-router": { useLocalSearchParams: () => params, useRouter: () => ({ push, back() {} }) },
  "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0 }) },
  "lucide-react-native": { Trash2: () => null, Plus: () => null, ArrowUpRight: () => null, BookOpen: () => null },
  "react-native-svg": { __esModule: true, default: () => null, Defs: () => null, LinearGradient: () => null, Rect: () => null, Stop: () => null },
});
const fill = async (ui, label, value) => {
  const input = ui.all("input").find(x => x.accessibilityLabel === label || x.placeholder === label);
  assert.ok(input, "missing " + label);
  await act(async () => input.onChangeText(value));
};

const expired = { id: "expired", status: "IN_PROGRESS", expiresAt: "2000-01-01T00:00:00Z",
  updatedAt: "2026-02-10T00:00:00Z", exam: { title: "Timed paper", slug: "mock" } };
const expectedExpired = { pathname: "/exam/[slug]/attempt", params: { slug: "mock", attemptId: "expired" } };
const summary = { completed: 3, active: 1, expired: 2 };
const readiness = {
  level: 4, mockCount: 1,
  practice: { track: "hsk-4", lessonSlug: "coffee", readingActivity: "dialogue", writingActivity: "builder" },
  skills: [{ skill: "LISTENING", correct: 2, total: 3, history: [{ id: "paper-1", title: "Mock 1", percent: 67 }] },
    { skill: "READING", correct: 0, total: 0, history: [] }],
  writing: { pending: 1, reviewed: 2, unanswered: 0, nextWriting: "/results/mock-1?question=12#question-12" },
};

test("progress links the selected level's reading, listening, pending writing and exact expired attempt", async t => {
  const pushes = [];
  const ui = await screen(t, "profile/progress", async url => {
    if (url === "/api/mobile/bootstrap") return { authenticated: true, previewMode: false, stats: { completedLessons: 2 } };
    assert.match(url, /level=4/);
    return { page: 1, pages: 1, summary, readiness, attempts: [expired] };
  }, native({level: "4"}, x => pushes.push(x)));
  assert.match(ui.text(), /2 of 3 correct/);
  assert.match(ui.text(), /2 reviewed.*1 to review/);
  assert.match(ui.text(), /3 completed.*1 active.*2 expired/i);
  await ui.press(/Practise listening/);
  await ui.press(/Practise reading/);
  await ui.press(/Review your next response/);
  await ui.press(/Finalize results/i);
  assert.deepEqual(pushes, [
    { pathname: "/learn/hsk/listening", params: {track: "hsk-4"} },
    { pathname: "/learn/[slug]", params: {slug: "coffee", activity: "dialogue"} },
    { pathname: "/results/[attemptId]", params: {attemptId: "mock-1", question: "12"} },
    expectedExpired,
  ]);
});

test("readiness displays an honest empty state and opens the right HSK mock library", async t => {
  let target;
  const ui = await screen(t, "profile/progress", async url => url.includes("bootstrap") ? {} : {
    page: 1, pages: 1, readiness: { ...readiness, mockCount: 0 }, attempts: [],
  }, native({}, x => { target = x; }));
  assert.doesNotMatch(ui.text(), /2 of 3 correct/);
  await ui.press(/Browse HSK 4 mocks/i);
  assert.deepEqual(target, { pathname: "/hsk-exams/[category]", params: {category: "level-4"} });
});

test("the dashboard distinguishes expired attempts and routes the learner to their goal's next lesson", async t => {
  const pushes = [];
  const ui = await screen(t, "learn/dashboard", async () => ({
    metrics: {}, recentAttempts: [expired], learningGoal: {trackId:"hsk-4", targetDate: null},
    summary: { progress: { completedLessons: 2, totalLessons: 10, completedSteps: 5, tracks: [{
      id: "hsk-4", title: "HSK 4", completedLessons: 2, totalLessons: 10, completedSteps: 5, totalSteps: 20,
      resumeLesson: { slug: "next", title: "Tea" },
    }] } },
  }), {
    ...native({}, x => pushes.push(x)),
    "@/components/DashboardHeader": { DashboardHeader: () => null },
    "@/components/LaoshiSpeechBubble": { LaoshiSpeechBubble: () => null },
  });
  await ui.press(/Finalize results/i);
  await ui.press(/Continue with Tea/);
  assert.deepEqual(pushes, [expectedExpired, { pathname: "/learn/[slug]", params: {slug: "next"} }]);
});

const storageFor = values => ({
  getItem: async key => values.get(key) ?? null,
  setItem: async (key, value) => { values.set(key, value); },
  removeItem: async key => { values.delete(key); },
});
const note = {id:"note-1", title:"Class", content:"New words.", revision: 3, lessonSlug:"tea"};

test("new draft survives malformed saves and remount, keeps its id and lesson, then clears only on durable ACK", async t => {
  const values = new Map();
  const writes = [];
  let response = null;
  const mount = () => screen(t, "profile/notes/index", async (_url, options) => {
    if (options.method === "POST") { writes.push(options.body); return response; }
    return { notes: [] };
  }, { ...native({lesson:"tea"}), "@react-native-async-storage/async-storage": storageFor(values) });
  const first = await mount();
  await fill(first, "Note title…", "Tea");
  await fill(first, "Write grammar reminders, phrases, or exam notes…", "喝茶");
  await first.press(/Save note/);
  assert.match(first.text(), /confirm.*save/i);
  assert.equal(values.size, 1);
  assert.match([...values.keys()][0], /learner.*tea/);
  const resumed = await mount();
  assert.equal(resumed.all("input").find(x => x.accessibilityLabel === "Note content").value, "喝茶");
  response = { saved: false };
  await resumed.press(/Save note/);
  assert.equal(values.size, 1);
  response = { saved: true };
  await resumed.press(/Save note/);
  assert.deepEqual(writes[2], writes[0]);
  assert.equal(writes[2].note.lessonSlug, "tea");
  assert.equal(values.size, 0);
  await resumed.press(/^New note$/);
  assert.equal(resumed.all("input").find(x => x.accessibilityLabel === "Note content").value, "");
});

test("notes show retry on read failure, page in sixes and offer the original lesson revision", async t => {
  const pushes = [];
  let online = false;
  const ui = await screen(t, "profile/notes/index", async url => {
    if (!online) throw Error("offline");
    return { page: url.endsWith("page=2") ? 2 : 1, pages: 2, count: 7, notes:[note] };
  }, { ...native({}, x => pushes.push(x)), "@react-native-async-storage/async-storage": storageFor(new Map()) });
  online = true;
  await ui.press(/Try again/);
  await ui.press(/Next page/);
  assert.match(ui.text(), /Page 2 of 2/);
  assert.equal(ui.all("input").length, 0);
  await ui.press(/^New note$/);
  await fill(ui, "Note content", "你好");
  await ui.press(/^Show notes$/);
  await ui.press(/^Resume draft$/);
  assert.equal(ui.all("input").find(x => x.accessibilityLabel === "Note content").value, "你好");
  await ui.press(/^Show notes$/);
  await ui.press(/Open lesson revision/);
  assert.deepEqual(pushes[0], {pathname:"/learn/revision/[slug]", params:{ slug:"tea" }});
});

test("a new note can be bound to a published lesson and unbound without changing the text", async t => {
  let saved;
  const ui = await screen(t, "profile/notes/index", async (url, options) => {
    if (url === "/api/mobile/courses") return { tracks: [{ id: "hsk-1", title: "HSK 1", lessons: [
      { slug:"tea", number: 3, title:"Drinking tea", chinese:"茶" },
    ] }] };
    if (options.method === "POST") { saved = options.body.note; return {saved:true}; }
    return { notes:[] };
  }, { ...native(), "@react-native-async-storage/async-storage": storageFor(new Map()) });
  await ui.press(/^New note$/);
  await fill(ui, "Note title…", "My words");
  await fill(ui, "Write grammar reminders, phrases, or exam notes…", "茶");
  await ui.press(/Related lesson/);
  await ui.press(/Drinking tea/);
  await ui.press(/Related lesson/);
  await ui.press(/^General study note$/);
  await ui.press(/Save note/);
  assert.equal(saved.lessonSlug, null);
  assert.equal(saved.content, "茶");
});

test("note detail reads the entire saved book, not a clipped list preview, and preserves a changed lesson association", async t => {
  const pages = [];
  const values = new Map();
  const content = "喝茶🫖。\n".repeat(100);
  let readPath, patched;
  const ui = await screen(t, "profile/notes/[noteId]", async (url, options) => {
    if (url === "/api/mobile/courses") return { tracks: [] };
    if (options.method === "PATCH") { patched = options.body.note; return { saved:true }; }
    readPath = url;
    return { notes: [{...note, content}] };
  }, {
    ...native({ noteId:note.id }),
    "@react-native-async-storage/async-storage": storageFor(values),
    "@/features/learn/RevisionBookShell": { RevisionBookShell: props => {
      pages.push({ key: props.bookmarkKey, parts: props.pages.map((_,i) => props.renderPage(i).props.children) });
      return null;
    }},
  });
  assert.equal(readPath, "/api/mobile/study-notes?noteId=note-1");
  assert.match(pages[0].key, /learner.*note-1/);
  assert.ok(pages[0].parts.length > 1);
  assert.equal(pages[0].parts.join(""), content);
  await ui.press(/^Edit$/);
  await ui.press(/Related lesson/);
  await ui.press(/^General study note$/);
  assert.equal(JSON.parse([...values.values()][0]).lessonSlug, null);
  await ui.press(/Save changes/);
  assert.equal(patched.lessonSlug, null);
  assert.equal(patched.content, content);
});

test("settings opens only the configured Mandario HTTPS account page, without relaying credentials", async t => {
  const opened = [];
  for (const base of ["http://localhost:3000", "https://mandario.joincampusly.tech.other.test", "https://mandario.joincampusly.tech"]) {
    const ui = await screen(t, "profile/settings", () => assert.fail("no sync"), {
      ...native(),
      "@/auth/AuthProvider": { useMandarioAuth: () => ({isConfigured:true, isLoaded:true, isSignedIn:true, userId:"learner"}) },
      "@clerk/clerk-expo": { useUser: () => ({user:{ firstName:"Test" }}) },
      "@/api/client": { API_BASE_URL: base },
      "react-native": { Linking: { openURL: async url => opened.push(url) } },
    });
    if (base === "https://mandario.joincampusly.tech") await ui.press(/security.*browser/i);
    else assert.equal(ui.button(/security.*browser/i), undefined);
  }
  assert.deepEqual(opened, ["https://mandario.joincampusly.tech/profile/settings"]);
});

test("saved-note and revision book share page navigation; the learner's bookmark resumes without touching the draft", async t => {
  const values = new Map();
  const content = "茶".repeat(300) + "A final thought.";
  const ui = await render(t, "profile/notes/[noteId]", async () => ({ notes: [{...note, content}] }), {
    ...native({noteId:note.id}),
    "@react-native-async-storage/async-storage": storageFor(values),
    "react-native": { PanResponder: { create: listeners => ({panHandlers: listeners}) } },
    "lucide-react-native": { ChevronsUp: () => null, ChevronDown: () => null, Hand: () => null, Bookmark: () => null, ChevronLeft: () => null, ChevronRight: () => null },
    "react-native-svg": { __esModule: true, default: () => null, Rect: () => null, Defs: () => null, LinearGradient: () => null, Stop: () => null, Path: () => null },
  }, {
    "@/features/learn/RevisionBookShell": "../src/features/learn/RevisionBookShell.tsx",
    "@/features/profile/NoteLessonPicker": "../src/features/profile/NoteLessonPicker.tsx",
  });
  await ui.press(/^Open book: Class$/);
  await ui.press(/^Next page$/);
  assert.match(ui.text(), /A final thought/);
  await ui.press(/^Bookmark page$/);
  assert.equal(values.get("mandario:note-page:learner:note-1"), "300");
  await ui.press(/^Close book$/);
  await ui.press(/Resume bookmark/);
  assert.match(ui.text(), /Page 2 of 2/);
  await ui.press(/^Edit$/);
  assert.equal(ui.all("input").find(x => x.accessibilityLabel === "Note content").value, content);
});

test("late acknowledgement on another mounted screen cannot erase a newer draft", async t => {
  const values = new Map();
  let finish;
  const posted = new Promise(resolve => { finish = resolve; });
  const mount = () => screen(t, "profile/notes/index", async (_url, options) =>
    options.method === "POST" ? posted : {notes:[]},
    { ...native(), "@react-native-async-storage/async-storage": storageFor(values) });
  const old = await mount();
  await old.press(/^New note$/);
  await fill(old, "Note title…", "Tea");
  await fill(old, "Note content", "Original");
  await act(async () => { void old.button(/Save note/).onPress(); });
  const newer = await mount();
  await fill(newer, "Note content", "More work");
  await act(async () => { finish({saved:true}); });
  assert.equal(values.size, 1);
  assert.equal(JSON.parse([...values.values()][0]).content, "More work");
});

test("conflicting id on a newer draft requires an explicit save-as-copy and keeps its new retry id", async t => {
  const values = new Map();
  const writes = [];
  const ui = await screen(t, "profile/notes/index", async (_url, options) => {
    if (!options.method) return { notes: [] };
    writes.push(options.body.note);
    if (writes.length === 1) throw Object.assign(new Error("already saved"), {status:409});
    return { saved: writes.length === 3 };
  }, { ...native(), "@react-native-async-storage/async-storage": storageFor(values) });
  await ui.press(/^New note$/);
  await fill(ui, "Note title…", "Tea");
  await fill(ui, "Note content", "More work");
  await ui.press(/Save note/);
  assert.equal(writes.length, 1);
  await ui.press(/Save as a copy/);
  assert.notEqual(writes[0].id, writes[1].id);
  assert.equal(JSON.parse([...values.values()][0]).id, writes[1].id);
  await ui.press(/Save note/);
  assert.deepEqual(writes[2], writes[1]);
  assert.equal(values.size, 0);
});
