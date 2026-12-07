import assert from "node:assert/strict";
import test from "node:test";
import { QuestionSection } from "../generated/prisma/enums";
import { listeningReadingPracticePoints, scoreExamAttempt } from "../lib/exam-scoring";

test("scoreExamAttempt computes overall score and HSK section breakdown", () => {
  const questions = [
    {
      id: 1,
      databaseId: "q1",
      section: QuestionSection.LISTENING,
      question: "他每天早上七点去学校。",
      pinyin: "Tā měitiān zǎoshang qī diǎn qù xuéxiào.",
      englishTranslation: "He goes to school at 7:00 every morning.",
      audioUrl: null,
      options: ["7:00 AM", "8:00 AM"],
      correctAnswer: 0,
      explanation: "七点 = 7:00",
    },
    {
      id: 2,
      databaseId: "q2",
      section: QuestionSection.READING,
      question: "我买了一本书。",
      pinyin: "Wǒ mǎi le yì běn shū.",
      englishTranslation: "I bought a book.",
      audioUrl: null,
      options: ["本", "杯", "张"],
      correctAnswer: 0,
      explanation: "本 is the measure word for books.",
    },
    {
      id: 3,
      databaseId: "q3",
      section: QuestionSection.READING,
      question: "今天天气很冷。",
      pinyin: "Jīntiān tiānqì hěn lěng.",
      englishTranslation: "Today the weather is very cold.",
      audioUrl: null,
      options: ["Hot", "Cold"],
      correctAnswer: 1,
      explanation: "冷 = cold.",
    },
  ];

  const result = scoreExamAttempt(questions, { 1: 0, 2: 1 });

  assert.equal(result.totalQuestions, 3);
  assert.equal(result.correctCount, 1);
  assert.equal(result.incorrectCount, 1);
  assert.equal(result.unansweredCount, 1);
  assert.equal(result.percentage, 33.33);
  assert.equal(result.passed, false);

  assert.equal(result.sections.length, 2);
  assert.deepEqual(result.sections[0], {
    section: QuestionSection.LISTENING,
    total: 1,
    correct: 1,
    incorrect: 0,
    unanswered: 0,
    percentage: 100,
  });
  assert.deepEqual(result.sections[1], {
    section: QuestionSection.READING,
    total: 2,
    correct: 0,
    incorrect: 1,
    unanswered: 1,
    percentage: 0,
  });
});


test("HSK 3–6 listening/reading practice uses equally weighted sections", () => {
  const sections = [
    { section: QuestionSection.LISTENING, total: 40, correct: 40, incorrect: 0, unanswered: 0, percentage: 100 },
    { section: QuestionSection.READING, total: 60, correct: 12, incorrect: 48, unanswered: 0, percentage: 20 },
  ];
  // 52% question accuracy still reaches the existing 120/200 section-based mark.
  for (const level of [3, 4, 5, 6]) {
    assert.equal(listeningReadingPracticePoints(`hsk-${level}-mock`, { sections, reviewCount: 0 }), 120);
    assert.equal(listeningReadingPracticePoints(`hsk-${level}-mock`, {
      sections: sections.map(section => ({ ...section, percentage: 0 })), reviewCount: 0,
    }), 0);
  }
  for (const slug of ['hsk-1-mock', 'hsk-2-mock', 'other-quiz']) {
    assert.equal(listeningReadingPracticePoints(slug, { sections, reviewCount: 0 }), null);
  }
  assert.equal(listeningReadingPracticePoints('hsk-6-mock', { sections, reviewCount: 1 }), null);
  assert.equal(listeningReadingPracticePoints('hsk-6-mock', { sections: sections.slice(0, 1), reviewCount: 0 }), null);
  const writing = { ...sections[0], section: QuestionSection.WRITING };
  assert.equal(listeningReadingPracticePoints('hsk-6-mock', { sections: [...sections, writing], reviewCount: 0 }), null);
  assert.equal(listeningReadingPracticePoints('hsk-6-mock', { sections: [sections[0], writing], reviewCount: 0 }), null);
});
