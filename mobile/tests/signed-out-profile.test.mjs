import assert from "node:assert/strict";
import { test } from "node:test";
import { screen } from "./study-screen-host.mjs";

async function profile(t, overrides = {}, native = {}) {
  const routes = [];
  const session = { isLoaded: true, isConfigured: true, isSignedIn: false, userId: null, getToken: t.mock.fn(), ...overrides };
  const fetch = t.mock.fn();
  const ui = await screen(t, "(tabs)/profile", fetch, {
    "expo-router": { useRouter: () => ({ push: route => routes.push(route) }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) },
    "@/auth/AuthProvider": { useMandarioAuth: () => session },
    ...native,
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
  const signIn = ui.button(/^Sign in$/);
  assert.equal(signIn.accessibilityRole, "button");
  assert.equal(signIn.accessibilityLabel, "Sign in");
  const action = pressed => Object.assign({}, ...signIn.style({pressed}));
  assert.ok(action(false).minHeight >= 48);
  assert.ok(action(true).opacity < 1);
  await ui.press(/^Sign in$/);
  assert.deepEqual(routes, [{ pathname: "/(auth)/sign-in", params: { returnTo: "/profile" } }]);
});

test("Profile does not flash sign-in or expose a dashboard while restoring a session", async t => {
  const { ui } = await profile(t, { isLoaded: false });
  assert.deepEqual(ui.busyLabels(), ["Checking your account"]);
  assert.equal(ui.all("view").some(v => v.testID === "studio-header-painting"), false);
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
  assert.equal(ui.all("view").filter(v => v.testID === "studio-header-painting").length, 1);
  const decoration = ui.all("view").find(({ testID }) => testID === "profile-background");
  assert.equal(decoration?.accessibilityElementsHidden, true);
  assert.equal(decoration?.pointerEvents, "none");
  assert.equal(backdrop.contentFit, "cover");
  assert.equal(backdrop.contentPosition, "right");
  assert.ok(ui.all("view").some(v => v.testID === "profile-welcome-folio"));
  const greeting = ui.all("text").find(v => v.accessibilityLabel === "你好");
  assert.equal(greeting.accessibilityLanguage, "zh-Hans");
  const style = Object.assign({}, ...[backdrop.style].flat().filter(Boolean));
  assert.equal(style.opacity ?? 1, 1);
  const wash = ui.all("view").find(({ style }) => style?.backgroundColor === "rgba(250, 247, 242, 0.20)");
  assert.equal(wash?.pointerEvents, "none");
});

test("a signed-out folio never shows the previous learner’s profile, access stamp or private data", async t => {
  const { ui } = await profile(t, {
    userId:"previous", firstName:"Example", fullName:"Example Learner",
    email:"previous@example.test", avatarUrl:"https://example.test/previous.png",
  });
  assert.doesNotMatch(ui.text(), /Example Learner|previous@|Learning access|Dashboard|Account settings/);
  assert.ok(!ui.all("image").some(image => image.testID === "profile-photo"));
  assert.ok(!ui.all("view").some(view => view.testID === "profile-access-stamp"));
  assert.ok(ui.button(/^Sign in$/));
});

for (const [width, height, fontScale, left, right] of [[320,568,2,0,0],[375,812,1,0,0],[812,375,1,44,20]]) {
  test('signed-out Profile keeps scalable content and the Sign in control scrollable at ' + width + 'pt, ' + fontScale + '×', async t => {
    const inset = {top:0, bottom:96, left:0, right:0};
    const { ui } = await profile(t, {}, {
      "react-native": {useWindowDimensions: () => ({width, height, fontScale})},
      "react-native-safe-area-context": {useSafeAreaInsets: () => ({top:20, bottom:20, left, right})},
      "@/components/tabClearance": {useTabScrollInsets: () => ({contentInset:inset, scrollIndicatorInsets:inset})},
    });
    const scroll = ui.all("scroll")[0];
    assert.equal(scroll.contentInset.bottom, 96);
    assert.equal(scroll.scrollIndicatorInsets.bottom, 96);
    const content = Object.assign({}, ...scroll.contentContainerStyle);
    assert.deepEqual([content.paddingLeft, content.paddingRight], [left, right]);
    for (const pattern of [/Save your progress/, /Mandarin lessons/, /^Sign in$/]) {
      const text = ui.all("text").find(v => pattern.test(v.children));
      assert.ok(text && !text.numberOfLines && !text.maxFontSizeMultiplier && text.allowFontScaling !== false);
    }
    assert.equal(ui.all("button").length, 1);
    assert.ok(ui.button(/^Sign in$/));
  });
}
