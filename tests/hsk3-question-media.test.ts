import { mediaIsPublished } from "./exam-media-availability";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import mediaIndex from "../content/hsk3-question-media.json";
import exampleIndex from "../content/hsk3-question-examples.json";
import { focusedQuestionMedia } from "../lib/hsk-question-media";
import { resolveExamMedia } from "../lib/exam-media";
import { parseQuestionPresentation } from "../lib/hsk-paper";
import { createQuestionSnapshot, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import type { StoredQuestion } from "../lib/exam-questions";

test("all 25 HSK 3 papers use focused media in current rows and old attempt snapshots", () => {
  assert.equal(Object.keys(mediaIndex).length, 25 * 70);
  for (const code of new Set(Object.keys(mediaIndex).map(id => id.split("-q")[0]))) {
    const paper = JSON.parse(readFileSync(new URL(`../content/exams/${code}/paper.json`, import.meta.url), "utf8"));
    const stored: StoredQuestion[] = paper.questions.map((q: { options: string[] }) => ({ ...q,
      pinyin: null, englishTranslation: null, audioUrl: null,
      ...Object.fromEntries("ABCDEF".split("").map((letter, i) => [`option${letter}`, q.options[i] ?? ""])),
    }));
    const snapshot = createQuestionSnapshot(stored, paper.paperConfig);
    const before = JSON.stringify(snapshot);
    const questions = resolveAttemptQuestions(snapshot, []);
    for (const [i, q] of questions.entries()) {
      const original = paper.questions[i];
      const entry = mediaIndex[q.databaseId as keyof typeof mediaIndex];
      assert.deepEqual(entry.sourceImages, original.presentation.imageUrls);
      assert.deepEqual(focusedQuestionMedia(q.databaseId, parseQuestionPresentation(original.presentation))?.imageUrls, entry.images);
      assert.equal(q.databaseId, original.id);
      assert.equal(q.correctAnswer, original.correctAnswer.charCodeAt(0) - 65);
      assert.equal(q.options.length, entry.choiceCount ?? original.options.length);
      assert.equal(q.section, original.section);
      for (const url of entry.images) {
        assert.match(url, new RegExp(`/${q.section.toLowerCase()}-question-${i + 1}-[1-9]\\.webp$`));
        const media = resolveExamMedia(paper.slug, url.split("/").pop()!);
        assert.ok(media);
        assert.ok(mediaIsPublished(url, media.filename));
        assert.equal(media.isReading, q.section === "READING");
      }
    }
    assert.equal(JSON.stringify(snapshot), before, "immutable snapshot preserved");
  }
});

test("HSK 3 worked examples keep safe section access and edited questions keep their references", () => {
  assert.ok(Object.keys(exampleIndex).length > 0);
  for (const [id, urls] of Object.entries(exampleIndex)) {
    const code = id.split("-q")[0];
    const paper = JSON.parse(readFileSync(new URL(`../content/exams/${code}/paper.json`, import.meta.url), "utf8"));
    const q = paper.questions.find((q: { id: string }) => q.id === id);
    const result = focusedQuestionMedia(id, parseQuestionPresentation(q.presentation));
    assert.deepEqual(result?.exampleImages, urls);
    assert.ok(parseQuestionPresentation(result));
    for (const url of urls) {
      const media = resolveExamMedia(paper.slug, url.split("/").pop()!);
      assert.ok(media);
      assert.equal(media.isReading, q.section === "READING");
      assert.ok(mediaIsPublished(url, media.filename));
    }
  }
  const edited = { number: 1, part: "Edited", imageUrls: ["/api/exam-media/hsk-3-h31001/listening-page-99.webp"] };
  assert.equal(focusedQuestionMedia("h31001-q01", edited), edited);
});

test("both HSK 3 matching banks show the worked example from the start of their part", () => {
  assert.equal(Object.keys(exampleIndex).length, 25 * 70);
  const examples = exampleIndex as Record<string, string[]>;
  for (const code of new Set(Object.keys(examples).map(id => id.split('-q')[0]))) {
    for (const [first, last, source] of [[6,10,1], [46,50,41]]) {
      for (let number = first; number <= last; number++) {
        const id = `${code}-q${String(number).padStart(2,'0')}`;
        assert.deepEqual(examples[id], examples[`${code}-q${String(source).padStart(2,'0')}`], id);
      }
    }
  }
});
