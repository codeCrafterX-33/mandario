import test from "node:test";
import assert from "node:assert/strict";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import * as google from "../src/auth/googleSignIn.ts";
import * as paths from "../src/auth/nativeReturnPath.ts";
import { PAPER_THEME } from "../src/theme/tokens.ts";

const flatten = style => Object.assign({}, ...[style].flat());
const pass = ({children}) => children;

async function mount(t, options = {}) {
  const routes = [], activated = [], calls = [];
  const ui = await screen(t, "(auth)/sign-up", () => assert.fail("No API request expected"), {
    "expo-router": {
      useRouter: () => ({ replace: href => routes.push(href) }),
      useLocalSearchParams: () => ({ returnTo: options.returnTo ?? "/profile" }),
      Redirect: ({href}) => { routes.push(href); return null; },
    },
    "react-native-safe-area-context": {
      SafeAreaProvider: pass,
      useSafeAreaInsets: () => ({top:20, bottom:24, left:0, right:0, ...options.insets}),
    },
    "react-native": {
      KeyboardAvoidingView: pass, Platform: {OS:"ios"},
      useWindowDimensions: () => options.dimensions ?? {width:390,height:844,fontScale:1},
    },
    "@/auth/nativeReturnPath": paths,
    "@/auth/googleSignIn": google,
    "@/auth/AuthProvider": {useMandarioAuth: () => ({ isConfigured:true, ...options.auth })},
    "@/components/usePreviousPage": { usePreviousPage: () => ({goBack: () => routes.push("back")}) },
    "@clerk/clerk-expo": {
      useSSO: () => ({ startSSOFlow: options.startSSO ?? (() => assert.fail("Unexpected Google request")) }),
      useSignUp: () => ({
        isLoaded: options.loaded ?? true,
        setActive: async ({session}) => { activated.push(session); },
        signUp: {
          create: async ({emailAddress, password}) => {
            calls.push(["create", emailAddress, password === "test-password"]);
          },
          prepareEmailAddressVerification: async ({strategy}) => { calls.push(["prepare", strategy]); },
          attemptEmailAddressVerification: async ({code}) => {
            calls.push(["verify"]);
            if (code !== "123456") throw new Error("Invalid verification code.");
            return {status:"complete",createdSessionId:"verified"};
          },
          ...options.signUp,
        },
      }),
    },
  });
  const input = label => ui.all("input").find(i => i.accessibilityLabel === label);
  const fill = (label, value) => act(async () => input(label).onChangeText(value));
  return {...ui, routes, calls, activated, input, fill};
}

for (const [width, height, fontScale, left, right] of [[320,568,2,0,0], [568,320,1,44,20], [390,844,1,0,0]]) {
  test("Create account remains scrollable and touch-friendly at " + width + "×" + height + " / " + fontScale + "× type", async t => {
    const ui = await mount(t, { dimensions:{width, height, fontScale}, insets:{left, right} });
    const scroll = ui.all("scroll")[0];
    assert.equal(scroll.keyboardShouldPersistTaps, "handled");
    assert.equal(scroll.keyboardDismissMode, "on-drag");
    const content = flatten(scroll.contentContainerStyle);
    assert.equal(content.paddingHorizontal, Math.max(left, right));
    assert.ok(content.paddingBottom > 24);
    assert.equal(ui.all("image").filter(i => i.accessibilityLabel === "Mandario").length, 1);
    assert.match(ui.text(), /Create account Continue with Google or Email address Password Continue Already have an account/);
    for (const field of ["Email address", "Password"]) {
      const props = ui.input(field);
      assert.ok(flatten(props.style).minHeight >= 48);
      assert.ok(!props.numberOfLines && props.allowFontScaling !== false);
    }
    for (const action of [/Close sign-up/, /Continue with Google/, /Show password/, /^Continue$/, /Already have an account/]) {
      const button = ui.button(action);
      const style = pressed => flatten(button.style({pressed}));
      assert.ok((style(false).height ?? style(false).minHeight) >= 48);
      assert.ok(style(true).opacity < 1);
    }
    assert.ok(ui.all("text").every(x => !x.numberOfLines && x.allowFontScaling !== false));
    assert.equal(ui.input("Email address").returnKeyType, "next");
    const highlighted = () => ui.all("view").some(v => flatten(v.style).borderColor === PAPER_THEME.vermilion[500]);
    assert.ok(!highlighted());
    await act(async () => ui.input("Email address").onFocus());
    assert.ok(highlighted());
    await act(async () => ui.input("Email address").onBlur());
    assert.ok(!highlighted());
    const focus = t.mock.fn();
    ui.input("Password").ref.current = {focus};
    ui.input("Email address").onSubmitEditing();
    assert.equal(focus.mock.callCount(), 1);
    assert.equal(ui.input("Password").autoComplete, "new-password");
    assert.equal(ui.input("Password").secureTextEntry, true);
    await ui.press(/Show password/);
    assert.equal(ui.input("Password").secureTextEntry, false);
    await ui.press(/Hide password/);
    assert.equal(ui.input("Password").secureTextEntry, true);
    await ui.press(/Close sign-up/);
    assert.deepEqual(ui.routes, ["back"]);
  });
}

test("required fields, Clerk email verification, a failed code and a successful retry", async t => {
  const ui = await mount(t);
  const alert = () => ui.all("text").find(v => v.accessibilityRole === "alert");
  await ui.press(/^Continue$/);
  assert.equal(alert().accessibilityLiveRegion, "polite");
  assert.match(ui.text(), /Enter your email address/);
  await ui.fill("Email address", "  learner@example.test ");
  await ui.press(/^Continue$/);
  assert.deepEqual(ui.calls, []);
  await ui.fill("Password", "test-password");
  await act(async () => ui.input("Password").onSubmitEditing());
  assert.deepEqual(ui.calls, [["create","learner@example.test",true],["prepare","email_code"]]);
  assert.match(ui.text(), /Verify email.*6-digit code/);
  assert.equal(ui.all("input").length, 1);
  assert.equal(ui.input("Verification code").textContentType, "oneTimeCode");
  assert.ok(!ui.button(/Google|Show password/));
  await ui.press(/Verify & continue/);
  assert.match(ui.text(), /Enter your verification code/);
  assert.equal(ui.calls.length, 2);
  await ui.fill("Verification code", "000000");
  await ui.press(/Verify & continue/);
  assert.match(ui.text(), /Invalid verification/);
  assert.deepEqual(ui.activated, []);
  await ui.fill("Verification code", "123456");
  await ui.press(/Verify & continue/);
  assert.equal(alert(), undefined);
  assert.deepEqual(ui.activated, ["verified"]);
});

test("credential errors leave the form usable and isolate pending requests", async t => {
  const wait = Promise.withResolvers();
  const ui = await mount(t, {signUp:{create: () => wait.promise}});
  await ui.fill("Email address","learner@example.test");
  await ui.fill("Password","test-password");
  await act(async () => { void ui.button(/^Continue$/).onPress(); });
  assert.ok(ui.all("button").some(b => b.accessibilityState?.busy && b.disabled));
  assert.ok(!ui.button(/Continue with Google/));
  assert.ok(ui.all("input").every(i => i.editable === false));
  await act(async () => wait.reject(new Error("Choose a stronger password.")));
  assert.match(ui.text(), /Choose a stronger password/);
  assert.ok(ui.button(/^Continue$/));
  assert.equal(ui.input("Email address").value, "learner@example.test");
  assert.deepEqual(ui.activated, []);
});

test("Google is separate from email; cancellation and unavailable Clerk never activate an account", async t => {
  const starts = [];
  const ui = await mount(t, { startSSO: async options => { starts.push(options); return {authSessionResult:{type:"cancel"}}; } });
  await ui.press(/Continue with Google/);
  assert.deepEqual(starts, [{strategy:"oauth_google",redirectUrl:"mandario://sso-callback"}]);
  assert.match(ui.text(), /cancelled/);
  assert.deepEqual(ui.activated, []);
  assert.deepEqual(ui.calls, []);
  const pending = await mount(t, {loaded:false});
  for (const action of [/Continue with Google/, /^Continue$/]) {
    await pending.press(action);
    assert.ok(pending.text().includes(google.waitingForSignIn));
  }
  assert.deepEqual(pending.calls, []);
});

test("sign-in preserves the native return path and drops external paths; configured and preview gates stay closed", async t => {
  const path = "/learn/revision/hello?fromLesson=1";
  for (const [returnTo, expected] of [[path,path],["https://example.test",undefined]]) {
    const ui = await mount(t, {returnTo});
    await ui.press(/Already have an account/);
    assert.deepEqual(ui.routes, [{ pathname:"/(auth)/sign-in", params:{returnTo:expected} }]);
  }
  for (const [auth, expected] of [[{isConfigured:false},"/(tabs)/profile"], [{isSignedIn:true},path]]) {
    const ui = await mount(t, {auth,returnTo:path});
    assert.deepEqual(ui.routes, [expected]);
    assert.equal(ui.all("input").length, 0);
  }
});
