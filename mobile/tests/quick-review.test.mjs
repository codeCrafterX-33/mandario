import assert from "node:assert/strict";
import { test } from "node:test";
import { act, useState } from "react";
import { screen } from "./study-screen-host.mjs";

const flatten = style => Object.assign({}, ...[style].flat());
const route = "learn/quick-review";
const router = { useRouter: () => ({}), useLocalSearchParams: () => ({}) };
const word = {
  kind: "Due vocabulary", prompt: "What does this word mean?", sentence: "中午", pinyin: "zhōngwǔ",
  choices: ["noon, midday", "and what about…? (follow-up)", "teacher", "to be (am, is, are)"],
  answer: 0, id: "noon", dueAt: "2025-01-01T00:00:00.000Z", explanation: "中午 · noon, midday",
};
const grammar = {
  kind: "Grammar", prompt: "Ask how a character is written:", sentence: "这个汉字＿＿写？",
  choices: ["怎么", "什么", "多少"], answer: 0, id: "writing", explanation: "Use 怎么 to ask how.",
};
const control = ui => ui.all("button").find(b => b.accessibilityRole === "switch");
const question = ui => ui.all("view").find(v => v.accessibilityRole === "progressbar");

test("Quick Review: Pinyin follows only the current prompt, keeps the blank and never submits an answer", async t => {
  const posts = [], practices = [];
  const items = [word, { ...word, id: "friend", kind: "Lesson vocabulary", sentence: "朋友", pinyin: "péngyou",
    choices: ["friend", "teacher"], dueAt: undefined, explanation: "朋友 · friend" }, grammar];
  const ui = await screen(t, route, async (_, options) => {
    if (!options?.body) return { items };
    posts.push(options.body);
    return { saved: true, correct: false };
  }, { "expo-router": router, "@/features/home/practice": { recordPractice: (_, id) => practices.push(id) } });
  assert.equal(control(ui).accessibilityState.checked, false);
  assert.equal(ui.button(/^Check answer$/), undefined);
  assert.doesNotMatch(ui.text(), /zhōng|noon, midday ·|中午 ·/);
  assert.equal(question(ui).accessibilityValue.text, "Question 1 of 3");
  await ui.press(/^teacher$/);
  await ui.press(/^Pinyin$/);
  assert.match(ui.text(), /zhōng wǔ/);
  assert.ok(ui.all("text").some(text => text.accessibilityLabel === "zhōngwǔ"));
  assert.equal(control(ui).accessibilityState.checked, true);
  assert.equal(ui.button(/^teacher$/).accessibilityState.checked, true);
  assert.doesNotMatch(ui.text(), /中午 ·/);
  assert.deepEqual(posts, []);
  assert.deepEqual(practices, []);
  await ui.press(/^Check answer$/);
  assert.deepEqual(posts, [{ id: word.id, selected: "teacher", dueAt: word.dueAt }]);
  assert.ok(ui.all("button").some(b => b.accessibilityLabel === "teacher, incorrect"));
  assert.ok(ui.all("button").some(b => b.accessibilityLabel === "noon, midday, correct answer"));
  await ui.press(/^Next question$/);
  assert.equal(question(ui).accessibilityValue.text, "Question 2 of 3");
  assert.equal(control(ui).accessibilityState.checked, true);
  assert.match(ui.text(), /péng you/);
  assert.doesNotMatch(ui.text(), /zhōng wǔ|péng yǒu/);
  await ui.press(/^friend$/);
  await ui.press(/^Check answer$/);
  await ui.press(/^Next question$/);
  assert.match(ui.text(), /hàn zì__xiě/);
  assert.doesNotMatch(ui.text(), /zěn|péng|Use 怎么/);
  await ui.press(/^Pinyin$/);
  assert.doesNotMatch(ui.text(), /hàn zì/);
  await ui.press(/^怎么$/);
  await ui.press(/^Check answer$/);
  await ui.press(/^Finish review$/);
  assert.match(ui.text(), /2 of 3 correct/);
  assert.equal(control(ui), undefined);
  assert.equal(posts.length, 1);
  assert.deepEqual(practices, ["word:noon", "review:friend", "review:writing"]);
});

test("Quick Review: older payloads use local prompt readings, never a Pinyin or listening answer", async t => {
  const questions = [{ ...word, pinyin: undefined }, { ...word, prompt: "Which pinyin matches this word?" },
    { ...word, kind: "Listening" }];
  const ui = await screen(t, route, async (_, options) => options?.body
    ? { saved: true, correct: true } : { items: questions }, { "expo-router": router });
  await ui.press(/^Pinyin$/);
  assert.match(ui.text(), /zhōng wǔ/);
  for (let i = 0; i < 2; i++) {
    await ui.press(/^noon, midday$/);
    await ui.press(/^Check answer$/);
    await ui.press(/^Next question$/);
    assert.equal(control(ui), undefined);
    assert.doesNotMatch(ui.text(), /zhōng wǔ/);
  }
});

for (const [width, height, fontScale] of [[320, 568, 1], [320, 568, 1.8], [430, 932, 1]]) {
  test(`Quick Review: one study painting, safe controls and real wrapping at ${width}pt/${fontScale}x`, async t => {
    const ui = await screen(t, route, async () => ({ items: [{ ...word, sentence: "公共汽车", pinyin: "gōng gòng qì chē" }] }), {
      "expo-router": router, "react-native": { useWindowDimensions: () => ({ width, height, fontScale }) },
      "./usePreviousPage": { usePreviousPage: () => ({ label: "Learn", goBack() {} }) },
      "lucide-react-native": { ChevronLeft: () => null },
      "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }) },
    }, { "@/components/StudioHeader": "../src/components/StudioHeader.tsx" });
    assert.equal(ui.all("image").length, 1);
    assert.ok(ui.all("view").some(v => flatten(v.style).paddingTop === 55 && flatten(v.style).backgroundColor === "transparent"));
    assert.ok(ui.all("text").some(t => t.children === "Quick Review" && flatten(t.style).textAlign === "center"));
    assert.ok(flatten(ui.all("scroll")[0].contentContainerStyle).paddingBottom >= 34);
    await ui.press(/^Pinyin$/);
    assert.match(ui.text(), /gōng gòng qì chē/);
    assert.ok(ui.all("text").every(t => !t.numberOfLines));
    const choices = ui.all("button").filter(v => v.accessibilityRole === "radio");
    assert.equal(choices.length, 4);
    for (const button of [control(ui), ...choices, ui.all("button").find(b => b.disabled)]) {
      const rest = flatten(button.style({ pressed: false }));
      const pressed = flatten(button.style({ pressed: true }));
      assert.ok(rest.minHeight >= 48);
      assert.ok(pressed.opacity < 1);
    }
    assert.ok(flatten(ui.all("text").find(t => t.children === "公共汽车").style).fontSize * 4 <= width - 40);
  });
}

test("Quick Review: hint remains available but never shows feedback during pending save", async t => {
  const pending = Promise.withResolvers();
  let writes = 0;
  const ui = await screen(t, route, async (_, options) => {
    if (!options?.body) return { items: [word] };
    writes++;
    return pending.promise;
  }, { "expo-router": router });
  await ui.press(/^noon, midday$/);
  const check = ui.button(/^Check answer$/);
  await act(async () => { check.onPress(); check.onPress(); });
  await ui.press(/^Pinyin$/);
  assert.match(ui.text(), /Saving answer/);
  assert.doesNotMatch(ui.text(), /中午 ·/);
  assert.equal(writes, 1);
  await act(async () => pending.resolve({ saved: true, correct: true }));
  assert.match(ui.text(), /中午 · noon, midday/);
});

for (const [width, height, fontScale] of [[430, 932, 1], [320, 568, 1.8]]) {
  test(`Quick Review: account and queue wait use only the round skeleton at ${width}pt/${fontScale}x`, async t => {
    let setLoaded, reads = 0;
    const pending = Promise.withResolvers();
    const refresh = Promise.withResolvers();
    const ui = await screen(t, route, async () => ++reads === 1 ? pending.promise : refresh.promise, {
      "expo-router": router, "react-native": { useWindowDimensions: () => ({ width, height, fontScale }) },
      "./usePreviousPage": { usePreviousPage: () => ({ label: "Learn", goBack() {} }) },
      "lucide-react-native": { ChevronLeft: () => null },
      "@/auth/AuthProvider": { useMandarioAuth() {
        const [isLoaded, load] = useState(false);
        setLoaded ??= load;
        return { isLoaded, isSignedIn: true, userId: "learner", getToken: async () => "test" };
      } },
    }, { "@/components/StudioHeader": "../src/components/StudioHeader.tsx" });

    function checkWait(label) {
      assert.deepEqual(ui.busyLabels(), [label]);
      const status = question(ui);
      assert.equal(status.accessible, true);
      assert.equal(status.accessibilityLiveRegion, "polite");
      assert.equal(status.pointerEvents, "none");
      assert.equal(status.children.props.accessibilityElementsHidden, true);
      assert.equal(status.children.props.importantForAccessibility, "no-hide-descendants");
      assert.equal(ui.all("image").length, 1);
      assert.match(ui.text(), /Quick Review/);
      assert.equal(ui.all("menu").length, 1);
      assert.ok(ui.button(/^Back to Learn$/));
      assert.equal(ui.all("button").length, 1);
      assert.equal(ui.all("switch").length, 0);
      assert.doesNotMatch(ui.text(), /Pinyin|Check answer|中午|Due vocabulary|\/ 4/);
      const [tools, prompt, options, footer] = status.children.props.children;
      assert.equal(flatten(tools.props.style).flexDirection, width < 320 * fontScale ? "column" : "row");
      assert.equal(tools.props.children[0].props.children[1].props.children.length, 4, "neutral progress segments");
      assert.equal(tools.props.children[1].props.style.minHeight, 48, "Pinyin switch space");
      assert.equal(prompt.props.children[1].props.children[1].props.style[0].minHeight, 28, "hint space");
      assert.equal(options.props.children.length, 4);
      assert.ok(options.props.children.every(row => flatten(row.props.style).minHeight === (height < 720 ? 48 : 60)));
      assert.equal(flatten(footer.props.children.props.style).minHeight, 56);
    }

    checkWait("Checking your account");
    assert.equal(reads, 0);
    await act(async () => setLoaded(true));
    checkWait("Loading your review queue");
    assert.equal(reads, 1);
    await act(async () => pending.resolve({ items: [word] }));
    assert.deepEqual(ui.busyLabels(), []);
    await ui.press(/^teacher$/);
    let done;
    await act(async () => { done = ui.client.refetchQueries({ queryKey: ["mobile-quick-review"] }); });
    assert.equal(reads, 2);
    assert.deepEqual(ui.busyLabels(), []);
    assert.equal(ui.button(/^teacher$/).accessibilityState.checked, true);
    await act(async () => { refresh.resolve({ items: [] }); await done; });
    assert.equal(ui.button(/^teacher$/).accessibilityState.checked, true);
  });
}
