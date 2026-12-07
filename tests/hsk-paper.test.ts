import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { startReadingAfterReview, canEditPaperSection, formatPaperTime, getPaperPhase, paperDuration, parsePaperConfig, withOneHourPaperDuration } from "../lib/hsk-paper";
import { createQuestionSnapshot, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { mapStoredQuestions, type StoredQuestion } from "../lib/exam-questions";
import { scoreExamAttempt } from "../lib/exam-scoring";
import { createLocalAttemptState, parseLocalAttemptState } from "../lib/exam-attempt-storage";
import { getAttemptAnswers } from "../lib/exam-attempt";
import { AnswerOption, QuestionSection } from "../generated/prisma/enums";
const manifest = JSON.parse(readFileSync(new URL("../content/exams/h21004/paper.json", import.meta.url), "utf8"));
const config = parsePaperConfig(manifest.paperConfig)!;
const stored: StoredQuestion[] = manifest.questions.map((q: { id: string; section: QuestionSection; questionText: string; options: string[]; correctAnswer: AnswerOption; explanation: string; presentation: unknown }) => ({ ...q, pinyin: null, englishTranslation: null, audioUrl: null, optionA: q.options[0], optionB: q.options[1], optionC: q.options[2] ?? "", optionD: q.options[3] ?? "", optionE: q.options[4] ?? "", optionF: q.options[5] ?? "" }));

test("H21004 phase boundaries enforce listening, transfer, reading and final deadline", () => {
  const start = 1_000_000;
  assert.equal(paperDuration(config), 3080);
  assert.equal(getPaperPhase(config, start, start + 1579999).phase, "LISTENING");
  assert.equal(getPaperPhase(config, start, start + 1580000).phase, "TRANSFER");
  assert.equal(canEditPaperSection(QuestionSection.LISTENING, config, start, start + 1759999), true);
  assert.equal(canEditPaperSection(QuestionSection.READING, config, start, start + 1759999), true);
  assert.equal(getPaperPhase(config, start, start + 1760000).phase, "READING");
  assert.equal(canEditPaperSection(QuestionSection.LISTENING, config, start, start + 1760000), false);
  assert.equal(canEditPaperSection(QuestionSection.READING, config, start, start + 1760000), true);
  assert.equal(getPaperPhase(config, start, start + 3080000).phase, "FINISHED");
});

test("Full HSK 2 papers preserve their listening and transfer phases inside a 60-minute timer", () => {
  const oneHour = withOneHourPaperDuration(config);
  assert.equal(oneHour.listeningSeconds, config.listeningSeconds);
  assert.equal(oneHour.transferSeconds, config.transferSeconds);
  assert.equal(oneHour.readingSeconds, 1840);
  assert.equal(paperDuration(oneHour), 3600);
  assert.equal(getPaperPhase(oneHour, 1_000_000, 1_000_000 + 1760000).phase, "READING");
  assert.equal(getPaperPhase(oneHour, 1_000_000, 1_000_000 + 3600000).phase, "FINISHED");
  assert.equal(formatPaperTime(oneHour.transferSeconds), "3 min");
  assert.equal(formatPaperTime(oneHour.readingSeconds), "30 min 40 sec");
});

test("H21004 snapshots retain all 60 source positions, image groups and F answers", () => {
  const snapshot = createQuestionSnapshot([...stored].reverse(), config);
  const questions = resolveAttemptQuestions(snapshot, []);
  assert.equal(questions.length, 60);
  assert.equal(questions[0].databaseId, "h21004-q01");
  assert.equal(questions[13].correctAnswer, 5);
  assert.equal(questions[13].presentation?.optionImages?.length, 6);
  assert.equal(questions[16].options.length, 5);
  assert.equal(questions[40].correctAnswer, 3);
  const answers = Object.fromEntries(questions.map(q => [q.id, q.correctAnswer]));
  const score = scoreExamAttempt(questions, getAttemptAnswers(answers));
  assert.equal(score.correctCount, 60);
  assert.equal(score.percentage, 100);
  assert.deepEqual(score.sections.map(s => s.total), [35, 25]);
  assert.equal(scoreExamAttempt(questions, {}).unansweredCount, 60);
});

test("Legacy array snapshots remain readable without paper metadata or option F", () => {
  const legacy = { ...stored[0] }; delete legacy.optionF; delete legacy.presentation;
  assert.deepEqual(resolveAttemptQuestions(createQuestionSnapshot([legacy]), []), mapStoredQuestions([legacy]));
});

test("Local recovery keeps a six-option F answer", () => {
  const state = createLocalAttemptState({ attemptId: "paper", expiresAt: new Date(Date.now() + 60000).toISOString(), baseRevision: 0, currentQuestionIndex: 13, selectedAnswers: {14: 5}, reviewQuestionIds: [] });
  assert.equal(parseLocalAttemptState(JSON.stringify(state))?.selectedAnswers[14], 5);
});

test("H21004 listening 21–35 uses native pinyin choices without PDF strips, preserving indices and scores", () => {
  const questions = resolveAttemptQuestions(createQuestionSnapshot(stored, config), []);
  for (let number = 21; number <= 35; number++) {
    const q = questions[number - 1];
    assert.equal(q.presentation?.imageUrl, undefined);
    assert.equal(q.presentation?.optionPinyin?.length, 3);
    assert.deepEqual(q.options, manifest.questions[number - 1].options);
    assert.equal(q.correctAnswer, manifest.questions[number - 1].correctAnswer.charCodeAt(0) - 65);
  }
  assert.deepEqual(questions[30].presentation?.optionPinyin, ["jīchǎng", "lù shang", "fēijī shang"]);
  assert.ok(questions[0].presentation?.imageUrl); // genuine pictures remain images
  assert.ok(questions[35].presentation?.optionImages); // genuine reading picture choices remain
  const modified = { ...stored[30], optionA: "Edited option", presentation: { number: 31, part: "Listening", imageUrl: "/api/exam-media/hsk-2-h21004/q31.webp" } };
  assert.ok(mapStoredQuestions([modified])[0].presentation?.imageUrl); // no incorrect annotation on edited content
});

test("All 25 reading prompts use native text and preserve original picture groups and answer indices", () => {
  const legacy = stored.map(q => {
    const n = Number(q.id.slice(-2));
    if (n < 36) return q;
    const rest = { ...q.presentation } as import("../lib/hsk-paper").QuestionPresentation;
    delete rest.body;
    delete rest.statement;
    delete rest.optionRuby;
    return { ...q, presentation: { ...rest, imageUrl: `/api/exam-media/hsk-2-h21004/q${n}.webp` } };
  });
  const before = mapStoredQuestions(legacy);
  const after = mapStoredQuestions(stored);
  for (let i = 35; i < 60; i++) {
    const q = after[i];
    assert.ok(q.presentation?.body?.length);
    assert.equal(q.presentation?.imageUrl, undefined);
    assert.deepEqual(q.options, before[i].options);
    assert.equal(q.correctAnswer, before[i].correctAnswer);
    assert.deepEqual(q.presentation, before[i].presentation); // old snapshots get the same layout
    if (i >= 45 && i < 50) assert.ok(q.presentation?.statement?.length);
    if ((i >= 40 && i < 45) || i >= 50) assert.equal(q.presentation?.optionRuby?.length, q.options.length);
    if (i < 40) assert.equal(q.presentation?.optionImages?.length, 6);
  }
  assert.equal(after[35].presentation!.body!.map(s => s.text).join(""), "不好意思，我还没学会游泳呢。");
  assert.equal(after[46].presentation!.statement!.map(s => s.text).join(""), "猫是弟弟家的。");
  assert.equal(after[59].presentation!.body!.map(s => s.text).join(""), "请你读一下这几个汉字。");
  const answers = Object.fromEntries(after.map(q => [q.id, q.correctAnswer]));
  assert.equal(scoreExamAttempt(after, answers).correctCount, 60);
  assert.equal(scoreExamAttempt(before, answers).correctCount, 60);
});


test("skipping review locks listening and preserves full reading time after reload", () => {
  const start = 1_000_000;
  const now = start + (config.listeningSeconds + 45) * 1000;
  const result = startReadingAfterReview(config, start, now);
  const restored = parsePaperConfig(JSON.parse(JSON.stringify(result.paper)))!;
  assert.equal(result.skippedSeconds, config.transferSeconds - 45);
  assert.equal(getPaperPhase(restored, start, now).phase, "READING");
  assert.equal(getPaperPhase(restored, start, now).secondsLeft, config.readingSeconds);
  assert.equal(canEditPaperSection(QuestionSection.LISTENING, restored, start, now), false);
  assert.equal(paperDuration(restored), paperDuration(config) - result.skippedSeconds);
});

test("reading transition is restricted to review time including zero seconds used", () => {
  const start = 1_000_000;
  assert.throws(() => startReadingAfterReview(config, start, start), /review time/);
  assert.throws(() => startReadingAfterReview(config, start, start + (config.listeningSeconds + config.transferSeconds) * 1000), /review time/);
  const result = startReadingAfterReview(config, start, start + config.listeningSeconds * 1000);
  assert.equal(parsePaperConfig(result.paper)?.transferSeconds, 0);
  assert.equal(getPaperPhase(result.paper, start, start + config.listeningSeconds * 1000).phase, "READING");
});


test("future section answers are accepted during listening and review", () => {
  const start = 1_000_000;
  for (const seconds of [0, config.listeningSeconds]) {
    assert.equal(canEditPaperSection(QuestionSection.READING, config, start, start + seconds * 1000), true);
    assert.equal(canEditPaperSection(QuestionSection.WRITING, { ...config, writingSeconds: 600 }, start, start + seconds * 1000), true);
  }
  assert.equal(canEditPaperSection(QuestionSection.READING, config, start, start + paperDuration(config) * 1000), false);
});
