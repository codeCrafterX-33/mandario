import { test } from "node:test";
import assert from "node:assert/strict";
import { screen as render } from "./study-screen-host.mjs";

const screen = (t, route, api, native) => render(t, route, api, native,
  route === "learn/dashboard" ? {
    "@/components/LaoshiSpeechBubble": "../src/components/LaoshiSpeechBubble.tsx",
    "@/components/DashboardHeader": "../src/components/DashboardHeader.tsx",
  } : {});

function setup(overrides = {}) {
  const routes = [];
  const session = {
    isConfigured: true, isLoaded: true, isSignedIn: true, userId: "learner", firstName: "Mei",
    email: "mei@example.test", getToken: async () => "learner-token", ...overrides,
  };
  return {
    routes,
    native: {
      "lucide-react-native": { ChevronLeft: () => null, ArrowUpRight: () => null, BookOpen: () => null },
      "react-native-svg": { __esModule: true, default: () => null, Defs: () => null, LinearGradient: () => null, Rect: () => null, Stop: () => null },
      "./LaoshiMascot": { LaoshiMascot: () => null },
      "expo-router": { useRouter: () => ({ push: path => routes.push(path) }) },
      "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) },
      "@/auth/AuthProvider": { useMandarioAuth: () => session },
    },
  };
}

test("Profile contains identity, checked access, settings, sign out and one dashboard shortcut, never learner cards", async t => {
  let signOuts = 0;
  const {routes, native} = setup({ fullName: "Mei Lin", signOut: async () => { signOuts++; } });
  const ui = await screen(t, "(tabs)/profile", async (url, {token}) => {
    assert.equal(url, "/api/mobile/bootstrap");
    assert.equal(token, "learner-token");
    return { authenticated:true, previewMode:false, accessGranted:true, user:{id:"learner"} };
  }, native);
  assert.ok(ui.all("text").some(v => v.accessibilityRole === "header" && v.children === "Mei Lin"));
  const landscape = ui.all("image").find(i => i.testID === "profile-folio-landscape");
  assert.equal(landscape.contentPosition, "right");
  assert.equal(landscape.contentFit, "cover");
  assert.match(landscape.source.uri, /profile-ink-landscape\.webp$/);
  assert.ok(ui.all("view").some(v => v.testID === "profile-access-stamp"));
  assert.match(ui.text(), /mei@example.test/);
  assert.match(ui.text(), /Learning access.*active/i);
  assert.doesNotMatch(ui.text(), /Completed exams|HSK learning path|learning goal|Review Queue|Study notes|lessons completed/i);
  assert.equal((ui.text().match(/learning dashboard/gi) ?? []).length, 1);
  await ui.press(/Learning dashboard/i);
  await ui.press(/Account settings/i);
  await ui.press(/^Sign out$/);
  assert.deepEqual(routes, ["/learn/dashboard", "/profile/settings"]);
  assert.equal(signOuts, 1);
});

test("guest dashboard keeps the destination through sign in and does not request private learner data", async t => {
  const {routes, native} = setup({isSignedIn:false, userId:null, email:null, firstName:null});
  const ui = await screen(t, "learn/dashboard", () => assert.fail("guest fetch"), native);
  await ui.press(/Sign in/);
  assert.deepEqual(routes, [{pathname:"/(auth)/sign-in",params:{returnTo:"/learn/dashboard"}}]);
  assert.doesNotMatch(ui.text(), /Completed exams|HSK learning path|Sign out|Account settings/i);
});

test("dashboard reuses saved actions, level readiness, review queue, notes, word bank and the exact resumed attempt", async t => {
  const {routes,native} = setup();
  const read = [];
  const ui = await screen(t, "learn/dashboard", async (url, {token}) => {
    read.push([url,token]);
    return { user:{id:"learner"}, fullAccess:true, metrics:{completedExams:4, masteredWords:6, notesCount:2},
      resumeAttempt:{id:"a42",examSlug:"paper",examTitle:"My paper", expiresAt:"2099-01-01"},
      recentAttempts:[], summary:{due:3, practised:5, progress:{ tracks:[], totalLessons:20, completedLessons:2, completedSteps:7 }} };
  }, native);
  assert.deepEqual(read, [["/api/mobile/profile", "learner-token"]]);
  assert.match(ui.text(), /4 Completed exams/);
  assert.doesNotMatch(ui.text(), /Account settings|Sign out/i);
  for (const pattern of [/Readiness/i, /Review Queue/i, /Study Notes/i, /Saved words/i, /Review due words/i, /^Resume exam$/i]) await ui.press(pattern);
  assert.deepEqual(routes, ["/profile/progress", "/profile/review", "/profile/notes", "/vocabulary/word-bank",
    "/(tabs)/vocabulary?due=1", {pathname:"/exam/[slug]/attempt",params:{slug:"paper",attemptId:"a42"}}]);
});

const learner = {
  user: {id: "learner"}, fullAccess: true, metrics: {completedExams: 4, masteredWords: 6, activeAttempts: 1},
  recentAttempts: [], nextExam: {slug:"paper", title:"Your next mock"},
  summary: {
    practised: 10, due: 3, quizzes: 7, completedEpisodes: 2, totalEpisodes: 5,
    progress: {totalLessons: 30, completedLessons: 12, completedSteps: 71, tracks: [
      {id: "hsk-1", title: "HSK One", completedLessons: 10, totalLessons: 10, completedSteps: 60, totalSteps: 60, resumeLesson: null},
      {id: "hsk-2", title: "HSK Two", completedLessons: 2, totalLessons: 20, completedSteps: 11, totalSteps: 100, inProgress: true,
        resumeLesson: {slug: "tea", title: "Buying tea"}},
    ]},
  },
};

test("dashboard prioritizes the active lesson, tools and goal before the course list", async t => {
  const {routes, native} = setup();
  native["react-native-safe-area-context"] = { useSafeAreaInsets: () => ({ top: 63, bottom: 0, left: 0, right: 0 }) };
  const ui = await screen(t, "learn/dashboard", async () => learner, native);
  const bar = Object.assign({}, ...ui.all("view").find(v => v.testID === "dashboard-header").style);
  assert.equal(bar.paddingTop, 63 + 8);
  assert.equal(bar.backgroundColor, "transparent");
  assert.equal(ui.all("image").filter(i => i.source.uri?.endsWith("/profile-ink-landscape.webp")).length, 1);
  assert.equal(ui.all("view").some(v => v.testID === "studio-header-painting"), false);
  const header = ui.all("text").filter(v => v.accessibilityRole === "header" && v.children === "Learning Dashboard");
  assert.equal(header.length, 1);
  assert.equal(header[0].style.textAlign, "center");
  const back = ui.button(/^Back to Home$/);
  assert.ok(back.style.width >= 48 && back.style.height >= 48);
  assert.match(ui.text(), /Welcome, Mei.*12 of 30 lessons completed · 71 steps.*HSK Two Buying tea.*Continue learning Review Notes Revision Word Bank Set a study goal.*Create a goal Your courses.*HSK One.*HSK Two.*Buying tea.*4 Completed exams.*Your next mock/);
  await ui.press(/^Continue learning$/);
  assert.deepEqual(routes.shift(), {pathname:"/learn/[slug]",params:{slug:"tea"}});
  assert.doesNotMatch(ui.text(), /Admin dashboard|Account settings|available across devices/i);
  assert.deepEqual(ui.all("view").filter(v => v.accessibilityRole === "progressbar")
    .map(v => [v.accessibilityLabel, v.accessibilityValue.now, v.accessibilityValue.max]), [
      ["HSK Two step progress", 11, 100], ["HSK One completed lessons", 10, 10], ["HSK Two completed lessons", 2, 20],
    ]);
  for (const label of [/Create a goal/, /View your progress/, /Revisit this course/, /Resume · Buying tea/, /Lesson revision/, /View vocabulary progress/, /Explore exam papers/]) {
    await ui.press(label);
  }
  assert.deepEqual(routes, ["/profile/goal", "/profile/progress", {pathname:"/learn/books",params:{track:"hsk-1"}},
    {pathname:"/learn/[slug]",params:{slug:"tea"}}, "/learn/revision", "/vocabulary/progress", "/hsk-exams"]);
});

test("lower dashboard matches the web screenshot: performance, featured exam, vocabulary and the HSK learning path", async t => {
  const {routes, native} = setup();
  const ui = await screen(t, "learn/dashboard", async () => ({
    ...learner,
    metrics: {...learner.metrics, completedExams: 9, averageScore: 2.1, bestScore: 14.9, activeAttempts: 0, masteredWords: 0},
    nextExam: {slug: "free-hsk-1", title: "Free HSK 1 Full Mock Exam"},
    learningPath: [
      {level: 1, total: 4, completed: 2, nextSlug: "level-1-paper"},
      {level: 2, total: 0, completed: 0, nextSlug: null},
    ],
    recentAttempts: [{
      id: "finished-exam", exam: {title: "Last exam", slug: "free-hsk-1"}, status: "SUBMITTED",
      score: 14.9, submittedAt: "2026-12-12T18:00:00.000Z",
    }],
  }), native);
  assert.match(ui.text(), /9 Completed exams 2% Average score 15% Best score 0 Active attempts KEEP MOVING Free HSK 1 Full Mock Exam This exam is available to you and ready to start\. Open exam Vocabulary practice 0 words at mastery level 5\. Keep practicing to strengthen recall\. Open vocabulary.*Your HSK learning path Track completed exams at each level\. Choose the level that fits your studies\. HSK 1 2 of 4 available exams completed Next exam HSK 2 No exams currently available to you Browse exams Recent quizzes and exams Full history Last exam 15% · Completed · 2026-12-12 Review results/);
  const bar = ui.all("view").find(v => v.accessibilityLabel === "HSK 1 exam completion");
  assert.deepEqual(bar?.accessibilityValue, {min:0,max:4,now:2});
  assert.equal(ui.all("view").some(v => v.accessibilityLabel === "HSK 2 exam completion"), false);
  for (const label of [/^Open exam$/, /^Open vocabulary$/, /^Next exam$/, /^Browse exams$/, /^Full history$/, /^Review results$/]) await ui.press(label);
  assert.deepEqual(routes, [
    {pathname:"/exam/[slug]",params:{slug:"free-hsk-1"}}, "/(tabs)/vocabulary",
    {pathname:"/exam/[slug]",params:{slug:"level-1-paper"}}, "/hsk-exams", "/profile/progress",
    {pathname:"/results/[attemptId]",params:{attemptId:"finished-exam"}},
  ]);
});

test("no recommended exam and no attempt history retain the web's browse and empty states", async t => {
  const {routes, native} = setup();
  const ui = await screen(t, "learn/dashboard", async () => ({
    ...learner, nextExam: null, metrics: {...learner.metrics, masteredWords: 1},
  }), native);
  assert.match(ui.text(), /KEEP MOVING Find your next challenge.*Explore HSK exams Vocabulary practice 1 word at mastery level 5\./);
  assert.match(ui.text(), /Recent quizzes and exams Full history Logan Laoshi Start a quiz or exam and you’ll see your attempt here\./);
  await ui.press(/^Explore HSK exams$/);
  assert.deepEqual(routes, ["/hsk-exams"]);
});

test("a completed goal shows Logan’s congratulations and permits editing instead of creating another", async t => {
  const {routes, native} = setup();
  const ui = await screen(t, "learn/dashboard", async () => ({
    ...learner, learningGoal: {trackId:"hsk-1", targetDate:"2027-05-06"},
  }), native);
  assert.match(ui.text(), /Complete HSK One 10 of 10 lessons completed · Target May 6, 2027.*Logan Laoshi You’ve completed your course goal.*Edit goal.*Your courses/);
  assert.doesNotMatch(ui.text(), /Choose a course|Create a goal/);
  await ui.press(/Edit goal/);
  assert.deepEqual(routes, ["/profile/goal"]);
});

test("preview access never looks verified, and a failed sign out leaves a retryable control", async t => {
  const {native} = setup({ signOut: async () => { throw new Error("offline"); } });
  const ui = await screen(t, "(tabs)/profile", async () => ({authenticated:false, previewMode:true, accessGranted:true}), native);
  assert.doesNotMatch(ui.text(), /Learning access.*active/i);
  assert.ok(!ui.all("view").some(v => v.testID === "profile-access-stamp"));
  assert.ok(ui.button(/Try again/i));
  await ui.press(/^Sign out$/);
  assert.match(ui.text(), /couldn’t sign out/i);
  assert.ok(ui.button(/^Sign out$/));
});

test("denied access does not expose learner totals, and links back to account access", async t => {
  const {native, routes} = setup();
  const ui = await screen(t, "learn/dashboard", async () => ({
    user: {id: "learner"}, fullAccess: false, metrics: {completedExams: 21}, recentAttempts: [],
  }), native);
  assert.doesNotMatch(ui.text(), /Completed exams|My study notes|Saved words/i);
  await ui.press(/Check account access/);
  assert.deepEqual(routes, ["/(tabs)/profile"]);
});

test("a preview without Clerk explains sign-in is unavailable and never offers a guest lesson route", async t => {
  const {native, routes} = setup({isConfigured:false, isSignedIn:false, userId:null});
  const ui = await screen(t, "learn/dashboard", () => assert.fail("preview fetch"), native);
  assert.match(ui.text(), /Sign.in is unavailable/i);
  assert.ok(!ui.button(/Sign in|Explore lessons|guest/i));
  assert.deepEqual(routes, []);
});

test("compact Profile keeps long identity, access and 48pt actions at large type", async t => {
  const fullName = "王小明 · A very long learner family name";
  const email = "long.address.for.testing@example.test";
  const {native} = setup({ fullName, email });
  const ui = await screen(t, "(tabs)/profile", async () => ({
    authenticated:true, previewMode:false, accessGranted:false, user:{id:"learner"},
  }), { ...native, "react-native": {useWindowDimensions: () => ({width:320, height:568, fontScale:2})} });
  assert.ok(ui.all("view").some(view => view.testID === "profile-account-panel"));
  assert.ok(ui.all("text").some(v => v.children === fullName && v.accessibilityRole === "header" && !v.numberOfLines));
  assert.ok(ui.all("text").some(v => v.children === email && v.selectable && !v.numberOfLines));
  assert.match(ui.text(), /Learning access Not active.*Learning Dashboard.*Account settings.*Sign out/);
  assert.ok(!ui.all("view").some(v => v.testID === "profile-access-stamp"));
  for (const name of [/Learning Dashboard/, /Account settings/, /^Sign out$/]) {
    const action = ui.button(name);
    const style = pressed => Object.assign({}, ...action.style({pressed}));
    assert.ok(style(false).minHeight >= 48);
    assert.ok(style(true).opacity < 1);
  }
});

test("profile omits a stale access seal and never derives a missing name from the email", async t => {
  const { native } = setup({firstName:null, fullName:" ", email:"example.learner@example.test"});
  const ui = await screen(t, "(tabs)/profile", async () => ({
    authenticated:true, previewMode:false, accessGranted:true, user:{id:"other"},
  }), { ...native, "react-native": {useWindowDimensions: () => ({width:812, height:375, fontScale:1})},
    "react-native-safe-area-context": {useSafeAreaInsets: () => ({left:44, right:20, top:0, bottom:21})} });
  const content = Object.assign({}, ...ui.all("scroll")[0].contentContainerStyle);
  assert.deepEqual([content.paddingLeft, content.paddingRight], [44, 20]);
  assert.ok(ui.all("text").some(v => v.accessibilityRole === "header" && v.children === "Your account"));
  assert.ok(ui.button(/Try again/));
  assert.ok(!ui.all("view").some(v => v.testID === "profile-access-stamp"));
});
