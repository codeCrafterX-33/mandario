import assert from "node:assert/strict";
import { test } from "node:test";
import { screen } from "./study-screen-host.mjs";

async function dashboard(t, overrides = {}) {
  const routes = [];
  const getToken = t.mock.fn(async () => null);
  const auth = { isConfigured: true, isLoaded: true, isSignedIn: false, userId: null, getToken, ...overrides };
  const ui = await screen(t, "learn/dashboard", () => assert.fail("unexpected learner request"), {
    "@/auth/AuthProvider": { useMandarioAuth: () => auth },
    "@/components/DashboardHeader": { DashboardHeader: () => null },
    "./LaoshiMascot": { LaoshiMascot: () => null },
    "expo-router": { useRouter: () => ({ push: route => routes.push(route) }) },
    "react-native-svg": {},
  }, { "@/components/LaoshiSpeechBubble": "../src/components/LaoshiSpeechBubble.tsx" });
  assert.equal(getToken.mock.callCount(), 0);
  assert.doesNotMatch(ui.text(), /Explore lessons|as a guest|Your progress|Review queue|Completed exams/i);
  return { ui, routes };
}

test("Logan invites learners to sign in and the only dashboard action returns there after authentication", async t => {
  const { ui, routes } = await dashboard(t);
  assert.match(ui.text(), /Sign in to continue your lessons, set an HSK goal and track your exam scores/);
  assert.equal(ui.all("mascot")[0].mood, "tip");
  assert.match(ui.text(), /你好！ Nǐ hǎo!/);
  assert.ok(ui.all("view").some(view => view.accessibilityLabel === "Logan Laoshi: 你好！ Hello!"));
  assert.doesNotMatch(ui.text(), /YOUR LEARNING DASHBOARD/);
  assert.equal(ui.all("button").length, 1);
  await ui.press(/^Sign in to Mandario$/);
  assert.deepEqual(routes, [{ pathname: "/(auth)/sign-in", params: { returnTo: "/learn/dashboard" } }]);
});

test("a pending auth check hides stale identity, study data and actions", async t => {
  const { ui } = await dashboard(t, { isLoaded: false, isSignedIn: true, userId: "old", firstName: "Mei" });
  assert.match(ui.text(), /Checking your account/);
  assert.doesNotMatch(ui.text(), /Mei|Sign in/i);
  assert.equal(ui.all("button").length, 0);
});

test("a preview without sign-in does not suggest that lessons are available", async t => {
  const { ui } = await dashboard(t, { isConfigured: false });
  assert.match(ui.text(), /Sign-in is unavailable/);
  assert.doesNotMatch(ui.text(), /explore|guest/i);
  assert.equal(ui.all("button").length, 0);
});

test("signed-out goal editor invites sign-in with an exact return path and no private reads", async t => {
  const routes = [];
  const ui = await screen(t, "profile/goal", () => assert.fail("private read"), {
    "@/auth/AuthProvider": { useMandarioAuth: () => ({ isLoaded: true, isConfigured: true, isSignedIn: false }) },
    "expo-router": { useRouter: () => ({ push: path => routes.push(path) }) },
  });
  assert.match(ui.text(), /Plan your studies/);
  assert.ok(!ui.button(/Save goal/));
  await ui.press(/^Sign in to Mandario$/);
  assert.deepEqual(routes, [{ pathname: "/(auth)/sign-in", params: { returnTo: "/profile/goal" } }]);
});
