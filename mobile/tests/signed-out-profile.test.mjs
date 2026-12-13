import assert from "node:assert/strict";
import { test } from "node:test";
import { screen } from "./study-screen-host.mjs";

async function profile(t, overrides = {}) {
  const routes = [];
  const session = { isLoaded: true, isConfigured: true, isSignedIn: false, userId: null, getToken: t.mock.fn(), ...overrides };
  const fetch = t.mock.fn();
  const ui = await screen(t, "(tabs)/profile", fetch, {
    "expo-router": { useRouter: () => ({ push: route => routes.push(route) }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) },
    "@/auth/AuthProvider": { useMandarioAuth: () => session },
  });
  assert.equal(session.getToken.mock.callCount(), 0);
  assert.equal(fetch.mock.callCount(), 0);
  assert.doesNotMatch(ui.text(), /Learning Dashboard|Account settings →|Sign out|guest|Explore lessons/i);
  return { ui, routes };
}

test("signed-out Profile has one sign-in action and returns to Profile after auth", async t => {
  const { ui, routes } = await profile(t);
  assert.match(ui.text(), /Save your progress.*lessons.*goals.*notes.*across devices/i);
  assert.equal(ui.all("button").length, 1);
  await ui.press(/^Sign in$/);
  assert.deepEqual(routes, [{ pathname: "/(auth)/sign-in", params: { returnTo: "/profile" } }]);
});

test("Profile does not flash sign-in or expose a dashboard while restoring a session", async t => {
  const { ui } = await profile(t, { isLoaded: false });
  assert.deepEqual(ui.busyLabels(), ["Checking your account"]);
  assert.doesNotMatch(ui.text(), /Sign in|Save your progress/i);
  assert.equal(ui.all("button").length, 0);
});

test("unconfigured preview explains sign-in is unavailable without an actionable button", async t => {
  const { ui } = await profile(t, { isConfigured: false });
  assert.match(ui.text(), /Sign-in is unavailable in this preview/i);
  assert.equal(ui.all("button").length, 0);
});

test("signed-out Profile uses a visible ink landscape with the dashboard's parchment wash", async t => {
  const { ui } = await profile(t);
  const backdrop = ui.all("image").find(({ source }) => source?.uri?.endsWith("/profile-ink-landscape.webp"));
  assert.ok(backdrop);
  const decoration = ui.all("view").find(({ testID }) => testID === "profile-background");
  assert.equal(decoration?.accessibilityElementsHidden, true);
  assert.equal(decoration?.pointerEvents, "none");
  assert.equal(backdrop.contentFit, "cover");
  const style = Object.assign({}, ...[backdrop.style].flat().filter(Boolean));
  assert.equal(style.opacity ?? 1, 1);
  const wash = ui.all("view").find(({ style }) => style?.backgroundColor === "rgba(250, 247, 242, 0.20)");
  assert.equal(wash?.pointerEvents, "none");
});
