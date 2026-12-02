import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { HSK2_PAPER_CODES } from "../lib/hsk2-paper-codes";
import { mapStoredQuestions, type StoredQuestion } from "../lib/exam-questions";
import { createQuestionSnapshot, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { scoreExamAttempt } from "../lib/exam-scoring";
import nativeChoices from "../content/hsk2-native-listening-choices.json";

const storedPaper = (code: string) => {
  const paper = JSON.parse(readFileSync(new URL(`../content/exams/${code.toLowerCase()}/paper.json`, import.meta.url), "utf8"));
  const rows: StoredQuestion[] = paper.questions.map((q: { options: string[] }) => ({ ...q, pinyin: null, englishTranslation: null, audioUrl: null,
    ...Object.fromEntries("ABCDEF".split("").map((letter, i) => [`option${letter}`, q.options[i] ?? ""])),
  }));
  return { paper, rows };
};

test("all 24 HSK 2 papers use H20901-style Chinese/pinyin buttons for listening21–35", () => {
  assert.equal(Object.keys(nativeChoices).length, 22 * 15);
  for (const code of HSK2_PAPER_CODES) {
    const { paper, rows } = storedPaper(code);
    const snapshot = createQuestionSnapshot(rows, paper.paperConfig);
    const before = JSON.stringify(snapshot);
    const current = mapStoredQuestions(rows);
    const restored = resolveAttemptQuestions(snapshot, []);
    assert.deepEqual(restored, current, code);
    for (let i = 20; i < 35; i++) {
      const q = restored[i];
      assert.equal(q.options.length, 3, q.databaseId);
      assert.equal(q.presentation?.imageUrl, undefined, q.databaseId);
      assert.equal(q.presentation?.imageUrls, undefined, q.databaseId);
      assert.equal(q.presentation?.optionImages, undefined, q.databaseId);
      assert.equal(q.presentation?.optionPinyin?.length, 3, q.databaseId);
      assert.ok(q.options.every(option => !/^Choice |^[A-C]$/.test(option)), q.databaseId);
      assert.equal(q.correctAnswer, paper.questions[i].correctAnswer.charCodeAt(0) - 65);
      assert.ok(q.presentation?.exampleImages?.length, q.databaseId);
    }
    const answers = Object.fromEntries(restored.map(q => [q.id, q.correctAnswer]));
    assert.equal(scoreExamAttempt(restored, answers).correctCount, 60, code);
    assert.equal(JSON.stringify(snapshot), before, code);
  }
  for (const row of Object.values(nativeChoices)) for (const option of row.options) assert.doesNotMatch(option, /[A-C]|[0-9]．/);
  const wrapped = mapStoredQuestions(storedPaper("H21007").rows);
  assert.deepEqual(wrapped[22].options, ["一个", "两个", "一个也没进"]);
  assert.deepEqual(wrapped[24].options, ["生病了", "机票不见了", "没有买到鱼"]);
  assert.deepEqual(wrapped[28].options, ["出去吃", "不认识", "什么都可以"]);
  assert.deepEqual(wrapped[27].options, ["16岁", "19岁", "28岁"]);
  const q31 = mapStoredQuestions(storedPaper("H21003").rows)[30];
  assert.deepEqual(q31.options, ["不会说", "不太好", "非常好"]);
  assert.deepEqual(q31.presentation?.optionPinyin, ["bú huì shuō", "bù tài hǎo", "fēi cháng hǎo"]);
});

test("native choice data never contains answer keys or transcripts, and edited rows are preserved", () => {
  for (const row of Object.values(nativeChoices)) {
    assert.deepEqual(Object.keys(row).sort(), ["options", "pinyin", "sourceImages", "sourceOptions", "sourceQuestion"]);
  }
  const original = storedPaper("H21003").rows[30];
  for (const edited of [
    { ...original, optionA: "Edited option" },
    { ...original, questionText: "Edited question" },
    { ...original, presentation: { ...(original.presentation as object), imageUrls: ["/api/exam-media/hsk-2-h21003/listening-page-99.webp"] } },
  ]) {
    const q = mapStoredQuestions([edited])[0];
    assert.equal(q.options[0], edited.optionA);
    assert.ok(q.presentation?.imageUrls?.length);
  }
});
