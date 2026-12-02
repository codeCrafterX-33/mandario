import { mediaIsPublished } from "./exam-media-availability";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, statSync } from "node:fs";
import { HSK2_PAPER_CODES } from "../lib/hsk2-paper-codes";
import { resolveExamMedia } from "../lib/exam-media";
import { createQuestionSnapshot, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { type StoredQuestion } from "../lib/exam-questions";
import { ONE_HOUR_PAPER_SECONDS, paperDuration, withOneHourPaperDuration } from "../lib/hsk-paper";
import { validateHskPaperManifest } from "../lib/hsk-paper-manifest";
import { scoreExamAttempt } from "../lib/exam-scoring";

const sourceAnswers = JSON.parse(readFileSync(new URL("../docs/hsk2-audit/answer-keys.json", import.meta.url), "utf8")).answers;
const newPaperCodes = HSK2_PAPER_CODES.filter(code => code !== "H20901" && code !== "H21004");

test("Every added HSK 2 paper has 60 source-mapped questions, its audited key, page images, audio, and a one-hour schedule", () => {
  assert.equal(newPaperCodes.length, 22);
  for (const code of newPaperCodes) {
    const source = JSON.parse(readFileSync(new URL(`../content/exams/${code.toLowerCase()}/paper.json`, import.meta.url), "utf8"));
    const paper = validateHskPaperManifest(source, code);
    const timing = withOneHourPaperDuration(paper.paperConfig);
    assert.equal(paperDuration(timing), ONE_HOUR_PAPER_SECONDS, code);
    assert.equal(paper.questions.length, 60, code);

    const answerBank = sourceAnswers[code === "SAMPLE-HSK2" ? "20000" : code];
    assert.ok(answerBank, `audited answer bank for ${code}`);
    const stored: StoredQuestion[] = paper.questions.map(q => ({
      ...q,
      pinyin: null,
      englishTranslation: null,
      audioUrl: null,
      optionA: q.options[0],
      optionB: q.options[1],
      optionC: q.options[2] ?? "",
      optionD: q.options[3] ?? "",
      optionE: q.options[4] ?? "",
      optionF: q.options[5] ?? "",
    }));
    const attemptQuestions = resolveAttemptQuestions(createQuestionSnapshot(stored, timing), []);
    const selectedAnswers: Record<string, number> = {};
    const mediaUrls = new Set<string>();
    for (const [index, question] of attemptQuestions.entries()) {
      const answer = answerBank[String(index + 1)];
      const expected = answer === "√" ? 0 : answer === "×" ? 1 : answer.charCodeAt(0) - 65;
      assert.equal(question.correctAnswer, expected, `${code} question ${index + 1}`);
      selectedAnswers[question.id] = expected;
      const imageUrls = question.presentation?.imageUrls;
      if (index >= 20 && index < 35) {
        assert.equal(imageUrls, undefined, `${code} question ${index + 1}: native text choices, no scan`);
        assert.equal(question.presentation?.optionPinyin?.length, 3);
        assert.ok(question.options.every(option => !option.startsWith("Choice ")));
      } else if (index >= 40) {
        assert.ok(question.presentation?.body?.length, `${code} question ${index + 1}: native reading text`);
        assert.equal(imageUrls, undefined);
      } else if ((index >= 10 && index < 20) || (index >= 35 && index < 40)) {
        assert.equal(question.presentation?.optionImages?.length, question.options.length);
        assert.equal(imageUrls, undefined);
        question.presentation?.optionImages?.forEach(url => mediaUrls.add(url));
      } else assert.ok(imageUrls?.length, `${code} question ${index + 1} source pages`);
      for (const imageUrl of imageUrls ?? []) {
        assert.match(imageUrl, /\/(?:listening|reading)-question-\d+-\d+\.webp$/);
        assert.equal(imageUrl.includes("/reading-"), question.section === "READING", `${code} question ${index + 1} media phase`);
        mediaUrls.add(imageUrl);
      }
    }
    assert.equal(scoreExamAttempt(attemptQuestions, selectedAnswers).correctCount, 60, code);

    for (const url of mediaUrls) {
      const media = resolveExamMedia(paper.slug, url.split("/").pop()!);
      assert.ok(media, `${code} registered page image ${url}`);
      assert.ok(mediaIsPublished(url, media.filename), `${code} image published`);
      assert.equal(media.isReading, url.includes("/reading-"), `${code} page access phase`);
    }
    const audio = resolveExamMedia(paper.slug, "listening.mp3");
    assert.ok(audio);
    assert.ok(statSync(audio.filename).size > 0, `${code} listening audio exists`);
  }
});

test("Split reading prompts and shared answer banks retain every required source page", () => {
  const h20902 = JSON.parse(readFileSync(new URL("../content/exams/h20902/paper.json", import.meta.url), "utf8"));
  assert.deepEqual(h20902.questions[52].presentation.imageUrls.map((url: string) => url.split("/").pop()), ["reading-page-16.webp", "reading-page-17.webp"]);
  assert.deepEqual(h20902.questions[53].presentation.imageUrls.map((url: string) => url.split("/").pop()), ["reading-page-16.webp", "reading-page-17.webp"]);

  const h21007 = JSON.parse(readFileSync(new URL("../content/exams/h21007/paper.json", import.meta.url), "utf8"));
  assert.deepEqual(h21007.questions[47].presentation.imageUrls.map((url: string) => url.split("/").pop()), ["reading-page-10.webp", "reading-page-11.webp", "reading-page-12.webp"]);
  const tampered = structuredClone(h21007);
  tampered.questions[47].presentation.imageUrls[1] = "/api/exam-media/hsk-2-h20902/reading-page-11.webp";
  assert.throws(() => validateHskPaperManifest(tampered, "H21007"), /cross-paper asset/);
  const wrongPhase = structuredClone(h21007);
  wrongPhase.questions[47].presentation.imageUrls[1] = "/api/exam-media/hsk-2-h21007/listening-page-11.webp";
  assert.throws(() => validateHskPaperManifest(wrongPhase, "H21007"), /wrong-phase source page/);
});
