import assert from "node:assert/strict";
import path from "node:path";
import test from "node:test";
import esmock from "esmock";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VocabularyFlashcardCarousel } from "../components/vocabulary/VocabularyFlashcardCarousel";

Object.assign(globalThis, { React });

// Keep the actual attempt view, but don't load server actions, router or background CSS.
async function renderAttempt(currentQuestionIndex: number) {
  const { ExamEngine } = await esmock.strict(path.resolve("components/exam/ExamEngine.tsx"), {
    "next/navigation": { useRouter: () => ({}) },
    [path.resolve("app/exam/[slug]/attempt/actions.ts")]: {
      resetAttemptForDevelopment: assert.fail, saveAttemptProgress: assert.fail, submitAttempt: assert.fail,
    },
    [path.resolve("components/exam/ExamPaintedBackground.tsx")]: { ExamPaintedBackground: () => null },
  });
  return renderToStaticMarkup(React.createElement(ExamEngine, {
    title: "Reading quiz", categoryTitle: "Reading", slug: "reading-quiz",
    durationSeconds: 300, showDeveloperReset: false, allowPinyinToggle: false,
    initialAttempt: {
      id: "test-attempt", status: "IN_PROGRESS", currentQuestionIndex,
      selectedAnswers: { 1: 0, 3: 1 }, reviewQuestionIds: [1, 2], progressRevision: 1,
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    },
    questions: [1, 2, 3].map(id => ({
      id, section: "READING", question: "Choose the meaning of 水", options: ["water", "fire"],
      pinyin: null, audioUrl: null,
    })),
  }));
}

test("resumed multiple choice answers expose one labelled radio group, including option zero", async () => {
  const html = await renderAttempt(0);
  const group = html.match(/<fieldset\b[^>]*>[\s\S]*?<\/fieldset>/)?.[0];
  assert.ok(group, "answer choices must form a fieldset");
  assert.match(group, /<legend\b[^>]*>[^<]*Question 1/i);
  const choices = group.match(/<label\b[^>]*>[\s\S]*?<\/label>/g) ?? [];
  assert.equal(choices.length, 2);
  const radios = choices.map(label => label.match(/<input\b[^>]*type="radio"[^>]*>/)?.[0]);
  const name = radios[0]?.match(/name="([^"]+)"/)?.[1];
  assert.ok(name && radios[1]?.includes(`name="${name}"`));
  assert.ok(radios[0]?.includes("checked") && !radios[1]?.includes("checked"));
  assert.match(choices[0], /water/);
  assert.match(choices[1], /fire/);
});

test("review flags and navigator labels distinguish current, unanswered and answered questions", async () => {
  for (const index of [1, 2]) {
    const html = await renderAttempt(index);
    const flag = html.match(/<button\b[^>]*aria-pressed="(?:true|false)"[^>]*>[\s\S]*?<\/button>/g)
      ?.find(button => /Flag for review/i.test(button));
    assert.ok(flag?.includes(`aria-pressed="${index === 1}"`), "flag toggle exposes its state");
    const steps = html.match(/<button\b[^>]*aria-label="Question \d+,[^"]*"[^>]*>/g) ?? [];
    assert.deepEqual(steps.map(step => step.match(/aria-label="([^"]+)"/)?.[1]), [
      "Question 1, answered, flagged", "Question 2, unanswered, flagged", "Question 3, answered",
    ]);
    assert.deepEqual(steps.map(step => step.includes('aria-current="step"')), [false, index === 1, index === 2]);
  }
});

test("only the centered flashcard is a tab stop, including after changing cards", () => {
  const items = ["水", "火", "木"].map((hanzi, i) => ({
    id: String(i), hanzi, hskLevel: 1, pinyin: "", english: ["water", "fire", "wood"][i],
    partOfSpeech: null, exampleHanzi: null, examplePinyin: null, exampleEnglish: null, audioUrl: null,
  }));
  for (const activeIndex of [0, 1, 2]) {
    const html = renderToStaticMarkup(React.createElement(VocabularyFlashcardCarousel, {
      activeIndex, isFlipped: false, items, onFlip: assert.fail, onSelect: assert.fail, showPinyin: false,
    }));
    const cards = html.match(/<button\b[^>]*>/g) ?? [];
    const tabbable = cards.filter(card => !card.includes('tabindex="-1"'));
    assert.equal(tabbable.length, 1);
    assert.ok(tabbable[0].includes(`aria-label="${items[activeIndex].hanzi}, reveal meaning"`));
    // Chromium otherwise makes overflowing example text on hidden backs tab stops.
    const backs = html.match(/<div\b[^>]*vocab-carousel-back[^>]*>/g) ?? [];
    assert.equal(backs.filter(back => back.includes("inert")).length, items.length);
  }
});
