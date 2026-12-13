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
  const message = "Let’s pick up where you left off. Sign in to see your lessons, goals, and exam progress.";
  assert.ok(ui.text().includes(message));
  assert.ok(ui.all("view").some(view => view.accessibilityLabel === "Logan Laoshi: " + message));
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
