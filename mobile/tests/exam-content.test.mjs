import assert from "node:assert/strict";
import test from "node:test";
import { screen } from "./study-screen-host.mjs";
import { createAttemptSync } from "../src/features/exam/attemptSync.ts";
import * as timedPaper from "../src/features/exam/timedPaper.ts";

async function questionScreen(t, question, allowPinyinToggle = false) {
  const now = Date.now();
  const server = {
    attemptId: "sample", status: "IN_PROGRESS", serverNow: now, progressRevision: 0,
    startedAt: new Date(now).toISOString(), expiresAt: new Date(now + 60_000).toISOString(),
    exam: { title: "Practice", allowPinyinToggle }, currentQuestionIndex: 0,
    reviewQuestionIds: [], selectedAnswers: {}, paper: null,
    questions: [{ id: 1, section: "READING", options: ["True", "False"], ...question }],
  };
  return screen(t, "exam/[slug]/attempt", async () => server, {
    "expo-router": { useLocalSearchParams: () => ({ attemptId: "sample" }), useRouter: () => ({}) },
    "react-native": { AppState: { currentState: "active", addEventListener: () => ({ remove() {} }) } },
    "lucide-react-native": { Flag: () => null, Grid: () => null, Volume2: () => null },
    "@react-navigation/native": { useIsFocused: () => true },
    "expo-audio": { createAudioPlayer: () => assert.fail("Unexpected audio"), setAudioModeAsync: async () => {} },
    "@/features/exam/attemptSync": { createAttemptSync },
    "@/features/exam/timedPaper": timedPaper,
    "@/features/exam/attemptRecovery": { readLocalAttemptBackup: async () => null, storeLocalAttemptBackup: async () => {} },
  }, { "@/features/exam/ExamQuestionContent": "../src/features/exam/ExamQuestionContent.tsx" });
}

test("H20901 Q46 keeps the task, passage and true/false statement distinct", async t => {
  const ui = await questionScreen(t, {
    question: "Question 46: read the passage and decide whether the statement is true.",
    presentation: {
      part: "Reading · Part 3 · True/false",
      body: [{ text: "我上午去外面买了个新手机，九百多块钱，很便宜。" }],
      statement: [{ text: "那个手机不到一千元。" }],
    },
  });
  assert.match(ui.text(), /read the passage and decide/);
  assert.match(ui.text(), /Reading · Part 3/);
  assert.match(ui.text(), /九百多块钱/);
  assert.match(ui.text(), /Statement/);
  assert.match(ui.text(), /那个手机不到一千元/);
  assert.ok(ui.button(/^True$/));
});

test("H10901 Q21 presents the real picture separately from the optional worked example", async t => {
  const media = "/api/exam-media/hsk-1-h10901/";
  const ui = await questionScreen(t, {
    question: "Question 21: Read and decide whether the picture matches.",
    presentation: {
      part: "Reading · Part 1 · True or false",
      imageUrls: [media + "reading-choice-21-a.webp"],
      exampleImages: [media + "reading-example-21.webp"],
      body: [{ text: "写", pinyin: "xiě" }],
    },
  });
  assert.deepEqual(ui.all("image").map(v => v.source), [{
    uri: "https://example.test" + media + "reading-choice-21-a.webp",
    headers: { Authorization: "Bearer session-test" },
  }]);
  assert.match(ui.text(), /写/);
  assert.doesNotMatch(ui.text(), /xiě/);
  await ui.press(/view worked example/i);
  assert.match(ui.text(), /not a question to answer/i);
  assert.equal(ui.all("image").length, 2);
  await ui.press(/hide worked example/i);
  assert.equal(ui.all("image").length, 1);
});

test("H20901 Q21 hides option pinyin when the paper disables it", async t => {
  const ui = await questionScreen(t, {
    question: "Listen and choose the correct answer.", section: "LISTENING",
    options: ["牛奶", "苹果", "西瓜"],
    presentation: { optionPinyin: ["niúnǎi", "píngguǒ", "xīguā"] },
  });
  assert.match(ui.text(), /苹果/);
  assert.doesNotMatch(ui.text(), /píngguǒ|hide pinyin/i);
});

test("practice pinyin toggles all segment and plain readings without hiding the underlying text", async t => {
  const ui = await questionScreen(t, {
    question: "请选择。", pinyin: "Qǐng xuǎnzé.", options: ["天", "月"],
    presentation: {
      body: [{ text: "你", pinyin: "nǐ" }], statement: [{ text: "好", pinyin: "hǎo" }],
      optionRuby: [[{ text: "天", pinyin: "tiān" }]], optionPinyin: ["tiān", "yuè"],
    },
  }, true);
  for (const reading of ["Qǐng", "nǐ", "hǎo", "tiān", "yuè"]) assert.ok(ui.text().includes(reading), reading);
  await ui.press(/hide pinyin/i);
  assert.doesNotMatch(ui.text(), /Qǐng|nǐ|hǎo|tiān|yuè/);
  assert.match(ui.text(), /你.*好.*天.*月/);
});

test("six picture choices keep their order without sending session headers to external images", async t => {
  const options = [..."ABCDEF"];
  const optionImages = options.map(letter => "/api/exam-media/hsk-1-h10901/listening-choice-11-" + letter.toLowerCase() + ".webp");
  optionImages[5] = "https://other.test/last.webp";
  const ui = await questionScreen(t, {
    question: "Choose the matching picture.", options, presentation: { optionImages },
  });
  const images = ui.all("image");
  assert.deepEqual(images.map(v => v.source.uri), optionImages.map(src => new URL(src, "https://example.test").href));
  assert.equal(images[0].source.headers.Authorization, "Bearer session-test");
  assert.equal(images[5].source.headers, undefined);
});
