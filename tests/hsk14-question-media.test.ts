import { mediaIsPublished } from "./exam-media-availability";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { focusedQuestionMedia } from "../lib/hsk-question-media";
import { resolveExamMedia } from "../lib/exam-media";
import { parseQuestionPresentation } from "../lib/hsk-paper";
import { createQuestionSnapshot, resolveAttemptQuestions } from "../lib/exam-question-snapshot";
import { mapStoredQuestions, type StoredQuestion } from "../lib/exam-questions";

type MediaEntry = { sourceImages: string[]; images: string[]; part?: string };
type CropEntry = { questionId: string; source: string; crop: number[]; purpose: string; output: string };
const readJson = (path: string) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));

for (const [level, papers, questionsPerPaper] of [[1, 30, 40], [4, 24, 85]] as const) {
  test(`all ${papers} HSK ${level} papers use focused media without changing source answers or snapshots`, () => {
    const index = readJson(`../content/hsk${level}-question-media.json`) as Record<string, MediaEntry>;
    const examples = readJson(`../content/hsk${level}-question-examples.json`) as Record<string, string[]>;
    const codes = new Set(Object.keys(index).map(id => id.split("-q")[0]));
    assert.equal(codes.size, papers);
    assert.equal(Object.keys(index).length, papers * questionsPerPaper);
    for (const code of codes) {
      const paper = readJson(`../content/exams/${code}/paper.json`);
      assert.equal(paper.questions.length, questionsPerPaper);
      const stored: StoredQuestion[] = paper.questions.map((q: { options: string[] }) => ({ ...q,
        pinyin: null, englishTranslation: null, audioUrl: null,
        ...Object.fromEntries("ABCDEF".split("").map((letter, i) => [`option${letter}`, q.options[i] ?? ""])),
      }));
      const originalRows = JSON.stringify(stored);
      const snapshot = createQuestionSnapshot(stored, paper.paperConfig);
      const originalSnapshot = JSON.stringify(snapshot);
      const current = mapStoredQuestions(stored);
      const restored = resolveAttemptQuestions(snapshot, []);
      assert.deepEqual(restored, current, `${code}: current rows and old snapshots have identical presentation`);
      for (const [i, q] of restored.entries()) {
        const original = paper.questions[i];
        const entry = index[q.databaseId];
        assert.ok(entry, q.databaseId);
        assert.deepEqual(entry.sourceImages, original.presentation.imageUrls, q.databaseId);
        assert.deepEqual(focusedQuestionMedia(q.databaseId, parseQuestionPresentation(original.presentation))?.imageUrls, entry.images, q.databaseId);
        assert.equal(q.databaseId, original.id);
        assert.equal(q.section, original.section);
        assert.equal(q.correctAnswer, original.correctAnswer.charCodeAt(0) - 65, q.databaseId);
        assert.equal(q.options.length, original.options.length, q.databaseId);
        assert.equal(q.explanation, original.explanation);
        if (entry.part) assert.equal(q.presentation?.part, entry.part, q.databaseId);
        assert.ok(entry.images.length > 0, q.databaseId);
        assert.ok(examples[q.databaseId]?.length > 0, `${q.databaseId}: original worked example available`);
        assert.deepEqual(q.presentation?.exampleImages, examples[q.databaseId], q.databaseId);
        assert.ok(parseQuestionPresentation(q.presentation), q.databaseId);
        for (const url of entry.images) {
          assert.match(url, new RegExp(`/${q.section.toLowerCase()}-question-${i + 1}-[1-9]\\.webp$`));
          assert.ok(!entry.sourceImages.includes(url), `${q.databaseId}: whole source page replaced`);
          const media = resolveExamMedia(paper.slug, url.split("/").pop()!);
          assert.ok(media, url);
          assert.ok(mediaIsPublished(url, media.filename), url);
          assert.equal(media.isReading, q.section === "READING", url);
          assert.equal(media.isWriting, false, url);
        }
      }
      assert.equal(JSON.stringify(stored), originalRows, `${code}: database source rows preserved`);
      assert.equal(JSON.stringify(snapshot), originalSnapshot, `${code}: immutable snapshot preserved`);
    }
  });

  test(`HSK ${level} examples retain section access and edited media remains untouched`, () => {
    const examples = readJson(`../content/hsk${level}-question-examples.json`) as Record<string, string[]>;
    assert.ok(Object.keys(examples).length > 0);
    for (const [id, urls] of Object.entries(examples)) {
      const code = id.split("-q")[0];
      const paper = readJson(`../content/exams/${code}/paper.json`);
      const q = paper.questions.find((q: { id: string }) => q.id === id);
      assert.ok(q, id);
      const presentation = parseQuestionPresentation(q.presentation);
      const focused = focusedQuestionMedia(id, presentation);
      assert.deepEqual(focused?.exampleImages, urls, id);
      assert.ok(parseQuestionPresentation(focused), id);
      for (const url of urls) {
        assert.match(url, /\/(?:listening|reading)-example-[1-9]\d?\.webp$/);
        const media = resolveExamMedia(paper.slug, url.split("/").pop()!);
        assert.ok(media, url);
        assert.ok(mediaIsPublished(url, media.filename), url);
        assert.equal(media.isReading, q.section === "READING", url);
        assert.equal(media.isWriting, false, url);
      }
      const edited = { ...presentation!, imageUrls: [`/api/exam-media/${paper.slug}/${q.section.toLowerCase()}-page-99.webp`] };
      assert.equal(focusedQuestionMedia(id, edited), edited, `${id}: editor's replacement is preserved`);
    }
  });
}

test("HSK 4 final reading questions keep their shared passage and only their own prompt", () => {
  const index = readJson("../content/hsk4-question-media.json") as Record<string, MediaEntry>;
  const audit = readJson("../docs/hsk134-audit/hsk4-question-crops.json") as CropEntry[];
  for (const code of new Set(Object.keys(index).map(id => id.split("-q")[0]))) {
    const paper = readJson(`../content/exams/${code}/paper.json`);
    for (let number = 80; number <= 85; number++) {
      const id = `${code}-q${number}`;
      const original = paper.questions.find((q: { id: string }) => q.id === id);
      assert.ok(original, id);
      const crops = audit.filter(crop => crop.questionId === id);
      assert.deepEqual(crops.map(crop => crop.purpose), ["shared-passage", "question-prompt"], id);
      assert.deepEqual(crops.map(crop => crop.output), index[id].images, id);
      for (const crop of crops) {
        assert.ok(paper.questions.some((q: { presentation: { imageUrls: string[] } }) => q.presentation.imageUrls.includes(crop.source)), `${id}: registered original paper page only`);
        assert.match(crop.source, /\/reading-page-[1-9]\d?\.webp$/);
        assert.equal(crop.crop.length, 4);
        assert.ok(crop.crop.every(value => value >= 0 && value <= 1), id);
        assert.ok(crop.crop[2] > crop.crop[0] && crop.crop[3] > crop.crop[1], id);
      }
      assert.equal(crops[0].source, crops[1].source, `${id}: passage and prompt share original page`);
      assert.ok(crops[0].crop[3] <= crops[1].crop[1], `${id}: passage excludes answer prompts`);
    }
  }
});

// The sample importer assigned Q82 to page18, but its printed 82–83 passage is
// on page19. The overlay fixes presentation without rewriting the source row.
test("HSK 4 sample Q82 uses its printed passage on page19", () => {
  const audit = readJson("../docs/hsk134-audit/hsk4-question-crops.json") as CropEntry[];
  const q82 = audit.filter(crop => crop.questionId === "h40000-q82");
  const q83 = audit.filter(crop => crop.questionId === "h40000-q83");
  assert.ok(q82.every(crop => crop.source.endsWith("/reading-page-19.webp")));
  assert.deepEqual(q82[0].crop, q83[0].crop);
  assert.ok(q82[1].crop[3] <= q83[1].crop[1]);
});
