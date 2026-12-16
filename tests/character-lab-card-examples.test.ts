import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { characterLabCatalogue, characterLabCatalogueByLevel } from "../lib/character-lab-corpus";
import * as examples from "../lib/character-lab-card-examples";

type Line = { hanzi: string; pinyin: string };
type Lesson = { characters: Line[]; slug: string; number: number; lines: Line[] };
const { characterLabCardExamples } = examples;

// Includes both vocab examples (zh/en) and dialogue lines (chinese/english).
function lessonLines(value: unknown): Line[] {
  if (Array.isArray(value)) return value.flatMap(lessonLines);
  if (!value || typeof value !== "object") return [];
  const row = value as Record<string, unknown>;
  const hanzi = row.zh ?? row.chinese ?? row.hanzi;
  const english = row.en ?? row.english ?? row.meaning;
  const lines = typeof hanzi === "string" && typeof row.pinyin === "string" && typeof english === "string"
    ? [{ hanzi, pinyin: row.pinyin }]
    : [];
  return lines.concat(Object.values(row).flatMap(lessonLines));
}

const compact = (s: string) => s.normalize("NFC").toLowerCase().replace(/[\s\p{P}]/gu, "");

function containsExample(lines: Line[], example: Line) {
  return lines.some(line => compact(line.hanzi).includes(compact(example.hanzi)) &&
    compact(line.pinyin).includes(compact(example.pinyin)));
}

function loadLesson(level: number, number: number): Lesson {
  const file = `content/course/hsk-${level}/lessons/lesson-${String(number).padStart(2, "0")}.json`;
  const data = JSON.parse(readFileSync(file, "utf8"));
  return { characters: data.characters, slug: data.slug, number, lines: lessonLines(data) };
}

const lessons = {
  1: Array.from({ length: 12 }, (_, n) => loadLesson(1, n + 1)),
  2: Array.from({ length: 12 }, (_, n) => loadLesson(2, n + 1)),
} as const;

test("the example collection covers the writing targets of all twelve authored HSK 1 lessons", () => {
  const targets = new Set<string>();
  for (const lesson of lessons[1]) {
    for (const {hanzi} of lesson.characters) {
      targets.add(hanzi);
      // Unlike some starter cards (e.g. 口), each of the second batch examples
      // is already present in the lesson that introduces the character.
      if (lesson.number >= 7) {
        const example = characterLabCardExamples[hanzi];
        assert.ok(example && containsExample(lesson.lines, example), `missing lesson ${lesson.number} example for ${hanzi}`);
      }
    }
  }
  assert.deepEqual(Object.keys(characterLabCardExamples).sort(), [...targets].sort());
});

test("HSK 1 examples remain sourced from their linked HSK 1 lessons", () => {
  for (const [hanzi, example] of Object.entries(characterLabCardExamples)) {
    const entry = characterLabCatalogue.find(c => c.hanzi === hanzi);
    const found = lessons[1].some(lesson => entry?.lessonSlugs.includes(lesson.slug) && containsExample(lesson.lines, example));
    assert.ok(found, `missing linked HSK 1 source for ${example.hanzi} / ${example.pinyin}`);
  }
});

test("HSK 2 has one example per authored writing target and every course example matches a Hanzi/pinyin pair", () => {
  const byGlyph = examples.characterLabHsk2CardExamples;
  assert.ok(byGlyph, "missing HSK 2 examples");
  const targets = new Set(lessons[2].flatMap(l => l.characters.map(c => c.hanzi)));
  assert.equal(targets.size, 43);
  assert.deepEqual(Object.keys(byGlyph).sort(), [...targets].sort());
  const supplemental = new Set(["工", "入", "目"]);
  for (const [hanzi, example] of Object.entries(byGlyph)) {
    const hasLessonSource = lessons[2].some(lesson => containsExample(lesson.lines, example));
    assert.equal(!!example.supplemental, supplemental.has(hanzi), `incorrect example label: ${hanzi}`);
    assert.equal(hasLessonSource, !example.supplemental, `incorrect HSK 2 source: ${example.hanzi} / ${example.pinyin}`);
  }
  // These two words are already taught with matching readings in other tracks.
  assert.ok(containsExample(loadLesson(1, 5).lines, byGlyph.工));
  assert.ok(containsExample(loadLesson(4, 14).lines, byGlyph.入));
  // 目 is not the everyday standalone Mandarin word for “eye”; give a real compound.
  assert.equal(byGlyph.目.hanzi, "目光");
  assert.equal(compact(byGlyph.目.pinyin), "mùguāng");
  assert.match(byGlyph.了.pinyin, /\ble[.!?]?$/);
});

test("browse cards cover exactly their catalogue levels, with distinct uses for shared characters", () => {
  const byLevel = { 1: characterLabCardExamples, 2: examples.characterLabHsk2CardExamples };
  for (const level of [1, 2] as const) {
    const cards = characterLabCatalogueByLevel[level];
    assert.deepEqual(Object.keys(byLevel[level]).sort(), cards.map(c => c.hanzi).sort());
    for (const { hanzi } of cards) {
      const example = byLevel[level][hanzi];
      assert.ok(example.hanzi.includes(hanzi) && compact(example.hanzi) !== hanzi, `missing context: ${hanzi}`);
      assert.ok(example.meaning.trim() && /[a-z]/i.test(example.meaning), `missing English: ${hanzi}`);
      assert.ok(/[āáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜ]/u.test(example.pinyin.toLowerCase()), `missing tones: ${hanzi}`);
    }
  }
  const shared = characterLabCatalogue.filter(c => c.levels.includes(1) && c.levels.includes(2));
  assert.equal(shared.length, 11);
  for (const { hanzi } of shared) assert.notEqual(byLevel[1][hanzi].hanzi, byLevel[2][hanzi].hanzi, hanzi);
});
