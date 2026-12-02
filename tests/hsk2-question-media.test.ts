import { mediaIsPublished } from "./exam-media-availability";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import exampleIndex from "../content/hsk2-question-examples.json";
import mediaIndex from "../content/hsk2-question-media.json";
import { focusedQuestionMedia } from "../lib/hsk-question-media";
import { resolveExamMedia } from "../lib/exam-media";
import { parseQuestionPresentation } from "../lib/hsk-paper";

test("all 22 page-based HSK 2 papers have question-specific media with safe section access", () => {
  assert.equal(Object.keys(mediaIndex).length, 22 * 60);
  for (const [id, entry] of Object.entries(mediaIndex)) {
    const code = id.split("-q")[0];
    const paper = JSON.parse(readFileSync(new URL(`../content/exams/${code}/paper.json`, import.meta.url), "utf8"));
    const question = paper.questions.find((q: { id: string }) => q.id === id);
    assert.ok(question, id);
    assert.deepEqual(entry.sourceImages, question.presentation.imageUrls, id);
    const upgraded = focusedQuestionMedia(id, parseQuestionPresentation(question.presentation));
    assert.deepEqual(upgraded?.imageUrls, entry.images, id);
    assert.equal(upgraded?.number, question.presentation.number);
    for (const url of entry.images) {
      assert.match(url, new RegExp(`/${question.section.toLowerCase()}-question-${question.presentation.number}-[1-9]\\.webp$`));
      const asset = resolveExamMedia(paper.slug, url.split("/").pop()!);
      assert.ok(asset, url);
      assert.equal(asset.isReading, question.section === "READING");
      assert.equal(asset.isWriting, false);
      assert.ok(mediaIsPublished(url, asset.filename));
    }
  }
});

test("presentation upgrades leave edited media and the existing individual-image papers alone", () => {
  const original = { number: 1, part: "Listening", imageUrls: ["/api/exam-media/hsk-2-h21003/listening-page-99.webp"] };
  assert.equal(focusedQuestionMedia("h21003-q01", original), original);
  assert.deepEqual(focusedQuestionMedia("h20901-q01", original)?.imageUrls, original.imageUrls);
  assert.deepEqual(focusedQuestionMedia("h21004-q01", original)?.imageUrls, original.imageUrls);
  assert.equal(focusedQuestionMedia("h21003-q01", null), null);
  assert.equal(resolveExamMedia("hsk-2-h21003", "../listening-question-1-1.webp"), null);
  assert.equal(resolveExamMedia("hsk-2-unknown", "listening-question-1-1.webp"), null);
});

test("original worked examples are available separately from answerable questions", () => {
  assert.equal(new Set(Object.values(exampleIndex).flat()).size, 24 * 8);
  for (const [id, urls] of Object.entries(exampleIndex)) {
    const code = id.split("-q")[0];
    const paper = JSON.parse(readFileSync(new URL(`../content/exams/${code}/paper.json`, import.meta.url), "utf8"));
    const question = paper.questions.find((q: { id: string }) => q.id === id);
    const result = focusedQuestionMedia(id, parseQuestionPresentation(question.presentation));
    assert.deepEqual(result?.exampleImages, urls);
    assert.ok(parseQuestionPresentation(result));
    for (const url of urls) {
      const asset = resolveExamMedia(paper.slug, url.split("/").pop()!);
      assert.ok(asset);
      assert.equal(asset.isReading, question.section === "READING");
      assert.ok(mediaIsPublished(url, asset.filename));
    }
  }
});

test("both banks in HSK 2 matching parts retain their shared example", () => {
  assert.equal(Object.keys(exampleIndex).length, 24 * 60);
  for (const code of new Set(Object.keys(exampleIndex).map(id => id.split('-q')[0]))) {
    const examples = exampleIndex as Record<string, string[]>;
    for (const [first, last, source] of [[16,20,11], [56,60,51]]) {
      for (let number = first; number <= last; number++) {
        assert.deepEqual(examples[`${code}-q${number}`], examples[`${code}-q${source}`], `${code} Q${number}`);
      }
    }
  }
});
