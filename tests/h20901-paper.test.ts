import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, statSync } from "node:fs";
import { validateHskPaperManifest } from "../lib/hsk-paper-manifest";
import { resolveExamMedia } from "../lib/exam-media";
import { createQuestionSnapshot, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { scoreExamAttempt } from "../lib/exam-scoring";
import { getPaperPhase, paperDuration } from "../lib/hsk-paper";
import { type StoredQuestion } from "../lib/exam-questions";

const source = JSON.parse(readFileSync(new URL("../content/exams/h20901/paper.json", import.meta.url), "utf8"));
const paper = validateHskPaperManifest(source, "H20901");
const sourceKey = JSON.parse(readFileSync(new URL("../docs/hsk2-audit/answer-keys.json", import.meta.url), "utf8")).answers.H20901;
const stored: StoredQuestion[] = paper.questions.map(q => ({ ...q, pinyin: null, englishTranslation: null, audioUrl: null, optionA: q.options[0], optionB: q.options[1], optionC: q.options[2] ?? "", optionD: q.options[3] ?? "", optionE: q.options[4] ?? "", optionF: q.options[5] ?? "" }));

test("H20901 preserves every independently extracted source answer, including true/false and F", () => {
  const questions = resolveAttemptQuestions(createQuestionSnapshot([...stored].reverse(), paper.paperConfig), []);
  assert.equal(questions.length, 60);
  for (const [i, q] of questions.entries()) {
    const answer = sourceKey[String(i + 1)];
    const expected = answer === "√" ? 0 : answer === "×" ? 1 : answer.charCodeAt(0) - 65;
    assert.equal(q.databaseId, `h20901-q${String(i + 1).padStart(2, "0")}`);
    assert.equal(q.correctAnswer, expected, `Source answer ${i + 1}`);
    assert.ok(q.options[expected]);
  }
  assert.equal(questions[10].correctAnswer, 5); // Source question 11: F
  assert.equal(questions[15].options.length, 5);
  const result = scoreExamAttempt(questions, Object.fromEntries(questions.map(q => [q.id, q.correctAnswer])));
  assert.equal(result.correctCount, 60);
  assert.equal(result.percentage, 100);
  assert.deepEqual(result.sections.map(s => s.total), [35, 25]);
  assert.equal(scoreExamAttempt(questions, {}).unansweredCount, 60);
});

test("H20901 presents native Chinese/pinyin and only the 27 extracted picture assets", () => {
  const assets = new Set<string>();
  for (const q of paper.questions) {
    const p = q.presentation;
    for (const url of [p.imageUrl, ...(p.optionImages ?? [])].filter((s): s is string => Boolean(s))) {
      const asset = resolveExamMedia(paper.slug, url.split("/").pop()!);
      assert.ok(asset);
      assert.ok(statSync(asset.filename).size > 0);
      assert.equal(asset.isReading, q.section === "READING");
      assets.add(url);
    }
    if (p.number >= 21 && p.number <= 35) assert.equal(p.optionPinyin?.length, 3);
    if (p.number >= 36) {
      assert.ok(p.body?.some(s => s.pinyin));
      assert.equal(p.imageUrl, undefined);
    }
  }
  assert.equal(assets.size, 27);
  assert.equal(paper.questions[47].presentation.statement!.map(s => s.text).join(""), "7月15日是我的生日。");
  assert.ok(paper.questions[47].presentation.body!.map(s => s.text).join("").includes("我爸爸的生日"));
  const audio = resolveExamMedia(paper.slug, "listening.mp3")!;
  assert.ok(statSync(audio.filename).size > 0);
});

test("H20901 timing covers the encoded audio and locks phases on exact boundaries", () => {
  const start = 1_000_000, config = paper.paperConfig;
  assert.equal(config.listeningSeconds, 1560);
  assert.equal(paperDuration(config), 3060);
  assert.equal(getPaperPhase(config, start, start + 1559999).phase, "LISTENING");
  assert.equal(getPaperPhase(config, start, start + 1560000).phase, "TRANSFER");
  assert.equal(getPaperPhase(config, start, start + 1740000).phase, "READING");
  assert.equal(getPaperPhase(config, start, start + 3060000).phase, "FINISHED");
});

test("Paper import rejects shifted numbering, missing choices, cross-paper assets and option-bank drift", () => {
  for (const mutate of [
    (p: typeof source) => { p.questions[1].id = p.questions[0].id; },
    (p: typeof source) => { p.questions[10].options.pop(); },
    (p: typeof source) => { p.questions[0].presentation.imageUrl = "/api/exam-media/hsk-2-h21004/q1.webp"; },
    (p: typeof source) => { p.questions[40].options.reverse(); },
    (p: typeof source) => { p.questions[0].section = "READING"; },
  ]) {
    const edited = structuredClone(source); mutate(edited);
    assert.throws(() => validateHskPaperManifest(edited, "H20901"), /Invalid/);
  }
  const oldPaper = JSON.parse(readFileSync(new URL("../content/exams/h21004/paper.json", import.meta.url), "utf8"));
  assert.equal(validateHskPaperManifest(oldPaper, "H21004").questions.length, 60);
});

test("Media registration retains H21004 and rejects source documents, unknown papers and path traversal", () => {
  assert.ok(resolveExamMedia("hsk-2-h21004", "q60.webp"));
  assert.ok(resolveExamMedia("hsk-2-h20901", "r36-5.webp")?.isReading);
  for (const slug of ["../h20901", "hsk-2-h21334", "toString"]) assert.equal(resolveExamMedia(slug, "q1.webp"), null);
  for (const file of ["../paper.json", "answers.pdf", "listening-transcript.txt", "q0.webp", "q61.webp", "l16-5.webp", "r36-6.webp", "q1.webp/../../.env.local", "%2e%2e%2fpaper.json"]) assert.equal(resolveExamMedia("hsk-2-h20901", file), null);
  assert.ok(resolveExamMedia("hsk-2-h20902", "listening-page-2.webp"));
  assert.ok(resolveExamMedia("hsk-2-h20902", "reading-page-9.webp")?.isReading);
  for (const file of ["reading-page-0.webp", "listening-page-100.webp", "answers-page-1.webp"]) assert.equal(resolveExamMedia("hsk-2-h20902", file), null);
});
