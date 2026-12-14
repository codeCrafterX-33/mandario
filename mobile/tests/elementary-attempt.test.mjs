import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { checkpointEnglish } from "../src/features/exam/elementaryPromptEnglish.ts";
import { PAPER_THEME } from "../src/theme/tokens.ts";
import { act } from "react";
import { screen } from "./study-screen-host.mjs";
import { createAttemptSync } from "../src/features/exam/attemptSync.ts";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

const slug = "elementary-1-unit-1-checkpoint";
const title = "Elementary Comprehensive I Unit 1 Checkpoint · First Words & Sounds";
const paper = () => ({
  attemptId: "local", status: "IN_PROGRESS", exam: { slug, title, allowPinyinToggle: true, hskLevel: null },
  serverNow: Date.now(), expiresAt: new Date(Date.now() + 278000).toISOString(), progressRevision: 4,
  currentQuestionIndex: 0, selectedAnswers: {}, reviewQuestionIds: [], paper: null, paperPhases: null,
  questions: Array.from({ length: 12 }, (_, i) => ({
    id: i + 1, section: i < 3 ? "LISTENING" : "READING", question: i ? "谁是老师？" : "小林请谁喝茶？",
    pinyin: i ? "shéi shì lǎo shī?" : "xiǎo lín qǐng shéi hē chá?", options: ["姐姐", "朋友", "妈妈", "爸爸"],
    audioUrl: i < 3 ? "https://example.test/audio.mp3" : null,
    presentation: { number: i + 1, part: "", optionPinyin: ["jiě jie", "péng you", "mā ma", "bà ba"] },
  })),
});
// Exercise the published prompt with an in-memory learner DTO and synthetic
// options. No attempt is created, queried or submitted to the service.
function translatedPaper() {
  const data = paper();
  data.questions[0].question = "同学对谁说“谢谢”？";
  data.questions[0].pinyin = "tóng xué duì shéi shuō “xiè xie”？";
  data.questions[1].question = "说话的人是哪国人？";
  return data;
}
const flatten = value => Object.assign({}, ...[value].flat());
async function render(t, response, { width = 390, height = 844, fontScale = 1, attemptId = "local" } = {}) {
  const writes = [];
  const ui = await screen(t, "exam/[slug]/attempt", async (url, options) => {
    assert.equal(url, attemptId ? "/api/mobile/attempts/local" : "/api/mobile/exams/" + slug);
    if (!options.method) return response;
    writes.push(options);
    return { attemptId: "local", status: "IN_PROGRESS", accepted: true, progressRevision: options.body.baseRevision + 1 };
  }, {
    "expo-router": { useLocalSearchParams: () => ({ slug, attemptId }), useRouter: () => ({}) },
    "react-native": { useWindowDimensions: () => ({ width, height, fontScale }),
      AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
    "@react-navigation/native": { useIsFocused: () => true },
    "./usePreviousPage": { usePreviousPage: () => ({ label: "Quizzes", goBack() {} }) },
    "lucide-react-native": { Flag: () => null, Grid: () => null, ChevronLeft: () => null },
    "expo-audio": { createAudioPlayer: () => assert.fail("Unexpected mock paper audio") },
    "@/features/exam/timedPaper": timedPaper,
    "@/features/exam/attemptSync": { createAttemptSync },
    "@/features/exam/attemptRecovery": { readLocalAttemptBackup: async () => null, storeLocalAttemptBackup: async () => {} },
  }, {
    "@/components/StudioHeader": "../src/components/StudioHeader.tsx",
    "@/features/exam/ExamQuestionContent": "../src/features/exam/ExamQuestionContent.tsx",
  });
  return { ...ui, writes };
}

for (const dimensions of [{ width: 390, height: 844, fontScale: 1 }, { width: 320, height: 568, fontScale: 1.8 }]) {
  test(`Elementary checkpoint keeps the header and only masks the pending body at ${dimensions.width}pt, ${dimensions.fontScale}x`, async t => {
    const request = Promise.withResolvers();
    const ui = await render(t, request.promise, dimensions);
    assert.deepEqual(ui.busyLabels(), ["Loading checkpoint"]);
    assert.match(ui.text(), /Unit 1 Checkpoint/);
    assert.ok(ui.button(/^Back to Quizzes$/));
    assert.equal(ui.all("menu").length, 1);
    assert.equal(ui.all("view").filter(v => v.testID === "exam-attempt-painting").length, 1);
    assert.equal(ui.all("view").filter(v => v.testID === "studio-header-painting").length, 0);
    assert.doesNotMatch(ui.text(), /\d\d:\d\d|Question |Listening|Next/);
    assert.equal(ui.all("button").length, 1, "only the real back control (mock menu rendered separately)");
    assert.deepEqual(ui.writes, []);
    await act(async () => request.resolve(translatedPaper()));
    assert.deepEqual(ui.busyLabels(), []);
    const heading = ui.all("text").find(n => n.accessibilityRole === "header");
    assert.equal(heading.children, "Unit 1 Checkpoint");
    assert.equal(heading.accessibilityLabel, title);
    assert.equal(flatten(heading.style).textAlign, "center");
    assert.equal(heading.numberOfLines, undefined);
    assert.match(ui.text(), /Elementary I · 04:\d\d/);
    assert.equal(ui.button(/^Question navigator$/).accessibilityValue.text, "Listening, Question 1 of 12");
    assert.ok(ui.all("scroll").length);
    assert.equal(ui.all("button").filter(b => b.accessibilityRole === "radio").length, 4);
    assert.ok(ui.all("view").some(n => n.accessibilityRole === "radiogroup"));
    for (const name of [/^Pinyin$/, /^English$/, /^Flag for review$/, /^Question navigator$/, /^Play listening audio$/, /^A\. 姐姐$/, /^Next$/]) {
      const b = ui.button(name);
      const style = flatten(b.style({ pressed: false }));
      assert.ok((style.minHeight ?? style.height) >= 48, String(name));
      assert.ok(flatten(b.style({ pressed: true })).opacity < 1, "press feedback " + name);
    }
    const button = ui.button(/^Play listening audio$/);
    assert.equal(flatten(button.style({ pressed: false })).backgroundColor, PAPER_THEME.jade[600]);
    assert.equal(flatten(button.style({ pressed: true })).backgroundColor, PAPER_THEME.jade[700]);
    assert.ok(ui.text().includes("Play listening audio"));
    assert.equal(ui.button(/^English$/).accessibilityRole, "switch");
    assert.equal(ui.button(/^English$/).accessibilityState.checked, false);
    assert.equal(ui.all("switch").length, 2);
    assert.doesNotMatch(ui.text(), /Who is the classmate thanking/);
    await ui.press(/^English$/);
    assert.equal(ui.button(/^English$/).accessibilityState.checked, true);
    assert.match(ui.text(), /Who is the classmate thanking/);
    assert.match(ui.text(), /tóng xué/);
    await ui.press(/^Pinyin$/);
    assert.doesNotMatch(ui.text(), /tóng xué|péng you/);
    assert.match(ui.text(), /Who is the classmate thanking/);
    await ui.press(/^English$/);
    assert.doesNotMatch(ui.text(), /tóng xué|Who is the classmate thanking/);
    assert.deepEqual(ui.writes, []);
  });
}

test("Elementary tools preserve clip input, flag, selection, pinyin and navigation without premature submission", async t => {
  const ui = await render(t, paper());
  assert.match(ui.text(), /xiǎo lín/);
  await ui.press(/^Play listening audio$/);
  assert.deepEqual(ui.plays, [{ url: "https://example.test/audio.mp3", text: "小林请谁喝茶？", headers: undefined }]);
  await ui.press(/^Pinyin$/);
  assert.equal(ui.button(/^Pinyin$/).accessibilityState.checked, false);
  assert.doesNotMatch(ui.text(), /péng you|xiǎo lín/);
  await ui.press(/^B\. 朋友$/);
  assert.equal(ui.button(/^B\. 朋友$/).accessibilityState.checked, true);
  await ui.press(/^Flag for review$/);
  assert.equal(ui.button(/^Flag for review$/).accessibilityState.selected, true);
  await ui.press(/^Next$/);
  await ui.press(/^Previous$/);
  assert.equal(ui.button(/^B\. 朋友$/).accessibilityState.checked, true);
  await ui.press(/^Question navigator$/);
  assert.ok(ui.button(/^Question 1, answered, flagged$/));
  assert.ok(ui.text().includes(title));
  await ui.press(/^Question 4, unanswered$/);
  assert.equal(ui.button(/^Question navigator$/).accessibilityValue.text, "Reading, Question 4 of 12");
  assert.ok(!ui.button(/Play listening audio/));
  await ui.press(/^Pinyin$/);
  assert.match(ui.text(), /shéi shì lǎo shī/);
  await act(async () => { await new Promise(resolve => setTimeout(resolve, 300)); });
  const save = ui.writes.at(-1);
  assert.equal(save.method, "PATCH");
  assert.deepEqual(save.body.selectedAnswers, { 1: 1 });
  assert.deepEqual(save.body.reviewQuestionIds, [1]);
  assert.equal(save.body.currentQuestionIndex, 3);
  assert.ok(ui.writes.every(w => w.method === "PATCH"));
});

test("pending slug-only checkpoint has no invented timer, answer controls or HSK simulation label", async t => {
  const ui = await render(t, new Promise(() => {}), { attemptId: null });
  assert.deepEqual(ui.busyLabels(), ["Loading checkpoint"]);
  assert.match(ui.text(), /Unit 1 Checkpoint/);
  assert.doesNotMatch(ui.text(), /HSK|\d\d:\d\d/);
  assert.equal(ui.all("button").length, 1);
  assert.deepEqual(ui.writes, []);
});

test("a returned HSK paper wins over an Elementary route slug and retains its existing controls", async t => {
  const data = paper();
  data.exam = { title: "HSK 1 · Test paper", hskLevel: 1, allowPinyinToggle: false, slug: "hsk-1-h10901" };
  const ui = await render(t, data);
  assert.match(ui.text(), /HSK 1 · Test paper/);
  assert.doesNotMatch(ui.text(), /Unit 1 Checkpoint/);
  assert.equal(ui.all("button").filter(b => b.accessibilityRole === "radio").length, 0);
  assert.ok(ui.button(/^朋友$/));
  assert.ok(!ui.button(/^English$/));
  assert.ok(ui.button(/Play listening audio/));
  assert.deepEqual(ui.writes, []);
});

test("English follows the exact current prompt, never the display index or a stale version", async t => {
  const data = translatedPaper();
  [data.questions[0], data.questions[1]] = [data.questions[1], data.questions[0]];
  const ui = await render(t, data);
  await ui.press(/^English$/);
  assert.match(ui.text(), /speaker’s nationality/);
  await ui.press(/^Next$/);
  assert.match(ui.text(), /Who is the classmate thanking/);
  assert.doesNotMatch(ui.text(), /speaker’s nationality/);
  await ui.press(/^Next$/);
  assert.ok(!ui.button(/^English$/), "an unverified historical stem has no hint");
  assert.doesNotMatch(ui.text(), /Who is the classmate thanking|very good/);
  await ui.press(/^Previous$/);
  assert.match(ui.text(), /Who is the classmate thanking/);
});

test("the six Elementary sets each have 12 reviewed prompt-only hints; content drift fails closed", () => {
  // Test-only authoring input: never import the registry or question JSON into a mobile module.
  const units = JSON.parse(readFileSync(new URL("../../content/course/elementary-1/unit-checkpoints.json", import.meta.url), "utf8"));
  assert.equal(units.length, 6);
  for (const unit of units) {
    assert.equal(unit.questions.length, 12);
    for (const [i, source] of unit.questions.entries()) {
      const item = { id: i + 1, section: source.section, question: source.questionText };
      const key = unit.slug + ":q" + String(item.id).padStart(2, "0");
      const english = checkpointEnglish(unit.slug, item);
      assert.ok(english?.trim(), key + " needs prompt review");
      assert.doesNotMatch(english, /[\p{Script=Han}\n]|https?:|correct answer|explanation|audioText/iu);
      assert.equal(english.match(/___/g)?.length ?? 0, item.question.match(/___/g)?.length ?? 0, key);
      if (source.section === "READING") assert.equal(english, source.englishTranslation);
      if (source.section === "LISTENING") assert.ok(english.endsWith("?"));
      assert.equal(checkpointEnglish(unit.slug, { ...item, question: item.question + "旧" }), undefined);
      assert.equal(checkpointEnglish(unit.slug, { ...item, section: "WRITING" }), undefined);
      assert.equal(checkpointEnglish("hsk-1-unit-1-checkpoint", item), undefined);
    }
  }
});
