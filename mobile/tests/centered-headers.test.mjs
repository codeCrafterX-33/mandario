import assert from "node:assert/strict";
import { test } from "node:test";
import * as timedPaper from "../src/features/exam/timedPaper.ts";
import { screen } from "./study-screen-host.mjs";

const flatten = style => Object.assign({}, ...[style].flat());
const fill = { position: "absolute", top: 0, bottom: 0, left: 0, right: 0 };
const paint = ui => ui.all("view").filter(v => v.testID === "studio-header-painting");
const noIcon = () => null;
const realHeaders = {
  "@/components/StudioHeader": "../src/components/StudioHeader.tsx",
  "@/components/StudyMenu": "../src/components/StudyMenu.tsx",
};
const router = {
  useRouter: () => ({}), usePathname: () => "/results/practice",
  useLocalSearchParams: () => ({ attemptId: "practice" }),
};
function assertTitle(ui, title) {
  const node = ui.all("text").find(v => v.children === title && v.accessibilityRole === "header");
  assert.ok(node, title);
  assert.equal(flatten(node.style).textAlign, "center");
  assert.equal(node.numberOfLines, undefined, "title can wrap instead of being truncated");
}

for (const [width, fontScale] of [[390, 1], [320, 1.8]]) {
  test(`H10901 exam report and H10902 overview at ${width}pt/${fontScale}x centers both lines and preserves HSK 1 Back, menu and score`, async t => {
    let returned = 0;
    const title = "HSK 1 · H10901 Full Paper";
    const ui = await screen(t, "results/[attemptId]", async (path, opts) => {
      assert.equal(path, "/api/mobile/results/practice");
      assert.equal(opts.method, undefined);
      return { result: { title, level: 1, percentage: 75,
        review: { questions: [], sections: [], correctCount: 30, incorrectCount: 10, unansweredCount: 0 } } };
    }, {
      "expo-router": router,
      "react-native": { useWindowDimensions: () => ({width, height: 844, fontScale}),
        StyleSheet: {create: value => value, absoluteFill: fill} },
      "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 59, bottom: 0, left: 0, right: 0 }) },
      "./usePreviousPage": { usePreviousPage: () => ({ label: "HSK 1", goBack: () => { returned++; } }) },
      "lucide-react-native": { ChevronLeft: noIcon, Menu: noIcon },
    }, realHeaders);
    const eyebrow = ui.all("text").find(v => v.children === "EXAM REPORT");
    assert.equal(flatten(eyebrow.style).textAlign, "center");
    assert.equal(eyebrow.numberOfLines, undefined);
    assertTitle(ui, title);
    const [art] = paint(ui);
    assert.equal(paint(ui).length, 1);
    assert.deepEqual(art.style, fill);
    assert.equal(art.pointerEvents, "none");
    assert.equal(art.accessibilityElementsHidden, true);
    assert.equal(art.importantForAccessibility, "no-hide-descendants");
    const print = ui.all("image").find(i => i.source === 105);
    assert.equal(print.contentFit, "cover");
    assert.equal(print.contentPosition, "top");
    const header = ui.all("view").find(v => flatten(v.style).borderBottomColor && flatten(v.style).paddingTop != null);
    assert.equal(flatten(header.style).paddingTop, 59 + 8);
    assert.equal(header.children[0].type.name, "HeaderPainting", "paint must extend through the top inset, not just the controls");
    assert.equal(header.children[0].props.quiet, width === 320, "large labels remain legible over the painted margins");
    const back = ui.button(/^Back to HSK 1$/);
    assert.equal(back.style.width, ui.button(/^Open menu$/).style.width);
    assert.ok(back.style.width >= 48 && back.style.height >= 48);
    assert.ok(!ui.all("text").some(v => v.children === "HSK 1"), "Back uses its accessible name, not a competing title");
    const group = ui.all("view").find(v => v.children?.[1]?.props?.children === title);
    assert.equal(flatten(group.style).flex, fontScale > 1 ? undefined : 1, "large type can use the full row");
    assert.match(ui.text(), /75%/);
    const category = "HSK 1–2 Foundations";
    const overviewTitle = "HSK 1 · H10902 Full Paper";
    const overview = await screen(t, "exam/[slug]/index", async (path, opts) => {
      assert.equal(path, "/api/mobile/exams/hsk-1-h10902");
      assert.equal(opts.method, undefined);
      return { exam: { title: overviewTitle, category: { name: category }, hskLevel: 1, examType: "HSK_MOCK",
        duration: 40, questionCount: 40, subjects: ["Listening", "Reading"] }, listening: null };
    }, {
      "expo-router": { ...router, useLocalSearchParams: () => ({ slug: "hsk-1-h10902" }) },
      "react-native": { useWindowDimensions: () => ({ width, height: 844, fontScale }) },
      "@react-navigation/native": { useIsFocused: () => false },
      "expo-audio": { createAudioPlayer: () => assert.fail("Unexpected audio") },
      "@/features/exam/timedPaper": timedPaper,
      "./usePreviousPage": { usePreviousPage: () => ({ label: "HSK 1", goBack: () => { returned++; } }) },
      "lucide-react-native": { ChevronLeft: noIcon, Menu: noIcon },
    }, realHeaders);
    assertTitle(overview, overviewTitle);
    assert.equal(paint(overview).length, 0, "the exam's full-page painting must remain the only header background");
    const headerFill = view => flatten(view.all("view").find(v => flatten(v.style).borderBottomColor && flatten(v.style).paddingTop != null).style).backgroundColor;
    assert.equal(headerFill(overview), "transparent");
    assert.notEqual(headerFill(ui), "transparent");
    const heading = view => flatten(view.all("text").find(v => v.accessibilityRole === "header").style);
    assert.deepEqual(heading(overview), heading(ui));
    assert.deepEqual(flatten(overview.all("text").find(v => v.children === category).style), flatten(eyebrow.style));
    assert.equal(overview.button(/^Back to HSK 1$/).style.width, overview.button(/^Open menu$/).style.width);
    assert.ok(overview.button(/^Start Exam$/));
    await overview.press(/^Back to HSK 1$/);
    assert.equal(returned, 1);
    await ui.press(/^Back to HSK 1$/);
    assert.equal(returned, 2);
  });
}

test("the main tab title balances the menu on asymmetric insets without a second button", async t => {
  const ui = await screen(t, "(tabs)/profile", async () => ({}), {
    "expo-router": router,
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 47, right: 0 }) },
    "lucide-react-native": { Menu: noIcon },
  }, { "@/components/StudyMenu": realHeaders["@/components/StudyMenu"] });
  assertTitle(ui, "Profile");
  assert.equal(paint(ui).length, 1, "a loaded account's portrait is below the fixed bar");
  const menu = ui.button(/^Open menu$/);
  assert.ok(ui.all("view").some(v => v.pointerEvents === "none" && v.accessible === false && flatten(v.style).width === menu.style.width));
  assert.ok(ui.all("view").some(v => flatten(v.style).paddingLeft === 47 && flatten(v.style).paddingRight === 47));
  assert.equal(ui.button(/^Back to /), undefined);
});

test("large-text tab titles use the whole line on compact phones without hiding the menu", async t => {
  const ui = await screen(t, "(tabs)/profile", async () => ({}), {
    "expo-router": router,
    "react-native": { useWindowDimensions: () => ({ width: 320, height: 568, fontScale: 1.8 }) },
  });
  assertTitle(ui, "Profile");
  const title = ui.all("text").find(v => v.children === "Profile");
  assert.equal(flatten(title.style).alignSelf, "stretch");
  assert.equal(ui.all("menu").length, 1);
});

test("account screen titles center without centering the form inputs", async t => {
  for (const [page, title] of [["sign-in", "Sign in"], ["sign-up", "Create account"]]) {
    const ui = await screen(t, "(auth)/" + page, async () => assert.fail("unexpected fetch"), {
      "expo-router": router,
      "react-native-safe-area-context": { SafeAreaProvider: ({ children }) => children, useSafeAreaInsets: () => ({ top: 0, bottom: 0 }) },
      "react-native": { KeyboardAvoidingView: ({ children }) => children, Platform: { OS: "ios" } },
      "@/auth/nativeReturnPath": { nativeReturnPath: value => value },
      "@/auth/googleSignIn": {},
      "@/auth/AuthProvider": { useMandarioAuth: () => ({ isConfigured: true }) },
      "@clerk/clerk-expo": { useSSO: () => ({}), useSignIn: () => ({}), useSignUp: () => ({}) },
    });
    assertTitle(ui, title);
    assert.ok(ui.all("image").some(image => image.accessibilityLabel === "Mandario"));
    assert.deepEqual(ui.all("input").map(field => field.accessibilityLabel),
      [page === "sign-in" ? "Email or username" : "Email address", "Password"]);
    assert.ok(ui.all("input").every(v => flatten(v.style).textAlign !== "center"));
  }
});
