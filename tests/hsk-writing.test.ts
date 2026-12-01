import assert from "node:assert/strict";
import test from "node:test";
import { QuestionSection } from "../generated/prisma/enums";
import { getAttemptAnswers } from "../lib/exam-attempt";
import type { ExamQuestion } from "../lib/exam-questions";
import { scoreExamAttempt } from "../lib/exam-scoring";
import { canEditPaperSection, getPaperPhase, paperDuration, type PaperConfig } from "../lib/hsk-paper";

const base: Omit<ExamQuestion, "id" | "databaseId" | "section" | "options" | "correctAnswer" | "presentation"> = {
  question: "Source question", pinyin: null, englishTranslation: null, audioUrl: null, explanation: "Source key",
};

test("written responses survive validation while open writing stays outside automatic accuracy", () => {
  const questions: ExamQuestion[] = [
    { ...base, id: 1, databaseId: "a", section: QuestionSection.LISTENING, options: ["yes", "no"], correctAnswer: 0 },
    { ...base, id: 2, databaseId: "b", section: QuestionSection.READING, options: ["BCA"], correctAnswer: 0, presentation: { number: 2, part: "Order", responseMode: "TEXT_EXACT" } },
    { ...base, id: 3, databaseId: "c", section: QuestionSection.WRITING, options: ["她每天写日记。"], correctAnswer: 0, presentation: { number: 3, part: "Write", responseMode: "TEXT_REVIEW" } },
  ];
  const answers = getAttemptAnswers({ 1: 0, 2: "b c a", 3: "她每天都写日记。" });
  const score = scoreExamAttempt(questions, answers);
  assert.equal(score.objectiveCount, 2);
  assert.equal(score.reviewCount, 1);
  assert.equal(score.reviewAnsweredCount, 1);
  assert.equal(score.percentage, 100);
  assert.equal(score.passed, false);
  assert.equal(score.questions[2].status, "review");
  assert.equal(score.questions[2].selectedAnswer, "她每天都写日记。");
  assert.deepEqual(getAttemptAnswers({ 3: " " }), {});
});

test("writing starts after reading and locks earlier sections", () => {
  const paper: PaperConfig = { code: "H31001", audioUrl: "/api/exam-media/hsk-3-h31001/listening.mp3", listeningSeconds: 2100, transferSeconds: 300, readingSeconds: 1800, writingSeconds: 900 };
  assert.equal(paperDuration(paper), 5100);
  assert.equal(getPaperPhase(paper, 0, 4200_000).phase, "WRITING");
  assert.equal(canEditPaperSection(QuestionSection.WRITING, paper, 0, 4200_000), true);
  assert.equal(canEditPaperSection(QuestionSection.READING, paper, 0, 4200_000), false);
});
