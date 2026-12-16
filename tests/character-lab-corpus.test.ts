import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { characterLabCatalogue, characterLabCatalogueByLevel, characterLabLevelOrder } from "../lib/character-lab-corpus";
import { searchCharacterLab } from "../lib/character-lab-search";
import { normalizeStrokes } from "../lib/character-practice-pad";

const read = (file: string) => readFileSync(path.resolve(file));
const dataDir = "public/character-lab/strokes";
type Word = { hanzi: string; pinyin: string; meaning: string };
type Lesson = { number: number; slug: string; title: string; characters: Word[]; words: Word[] };

const levels = [1, 2] as const;
const loadLessons = (level: (typeof levels)[number]): Lesson[] => Array.from({ length: 12 }, (_, i) => {
  const file = `content/course/hsk-${level}/lessons/lesson-${String(i + 1).padStart(2, "0")}.json`;
  return JSON.parse(read(file).toString());
});
const lessons = { 1: loadLessons(1), 2: loadLessons(2) };
const targets = (level: (typeof levels)[number]) => [...new Set(lessons[level].flatMap(l => l.characters.map(c => c.hanzi)))];
const byId = new Map(characterLabCatalogue.map(c => [c.id, c]));

test("each course exposes its own targets in authored order; the combined catalogue has one stable ID per glyph", () => {
  const first = targets(1);
  const second = targets(2);
  const shared = second.filter(hanzi => first.includes(hanzi));
  assert.equal(first.length, 48);
  assert.equal(second.length, 43);
  assert.equal(shared.length, 11);
  assert.equal(characterLabCatalogue.length, 2663);
  assert.equal(byId.size, 2663);
  assert.deepEqual(characterLabCatalogue.slice(0, 80).map(c => c.id), [...new Set([...first, ...second])]);
  for (const level of levels) {
    assert.deepEqual(characterLabCatalogueByLevel[level].map(c => c.id), targets(level));
    const refs = new Set(characterLabCatalogueByLevel[level].flatMap(c => c.lessons.filter(l => l.level === level).map(l => l.slug)));
    assert.deepEqual([...refs].sort(), lessons[level].map(l => l.slug).sort());
    for (const c of characterLabCatalogueByLevel[level]) assert.strictEqual(c, byId.get(c.id));
  }
  for (const hanzi of shared) {
    const entry = byId.get(hanzi)!;
    assert.deepEqual(entry.levels, [1, 2]);
    assert.equal(entry.level, 1);
    assert.equal(entry.strokeDataUrl, `/character-lab/strokes/${hanzi.codePointAt(0)!.toString(16)}.json`);
  }
});

test("all 48 existing HSK 1 IDs, their order, and level-one lesson scope counts stay stable", () => {
  const ids = [..."人你好我不口国们十四水茶年月六去家有大小上下里书买果太了会说写看午回住电天气雨冷车开走到见问没完"];
  assert.deepEqual(characterLabCatalogue.slice(0, 48).map(c => c.id), ids);
  assert.deepEqual(characterLabCatalogueByLevel[1].map(c => c.id), ids);
  assert.deepEqual(lessons[1].map(l => characterLabCatalogue.filter(c => c.lessonSlugs.includes(l.slug)).length),
    [8, 7, 6, 6, 6, 5, 5, 5, 6, 5, 5, 6]);
});

test("lesson links only use levels that teach the glyph, with the first teaching lesson before all other uses in that level", () => {
  for (const entry of characterLabCatalogue.filter(entry => entry.lessons.length > 0)) {
    assert.match(entry.hanzi, /^\p{Script=Han}$/u);
    assert.equal(entry.id, entry.hanzi);
    const taught = levels.filter(level => targets(level).includes(entry.hanzi));
    assert.deepEqual(entry.levels, taught);
    assert.equal(entry.level, taught[0]);
    const references = taught.flatMap(level => {
      const course = lessons[level];
      const primary = course.find(l => l.characters.some(c => c.hanzi === entry.hanzi))!;
      return [primary, ...course.filter(l => l !== primary && (l.characters.some(c => c.hanzi === entry.hanzi)
        || l.words.some(w => w.hanzi.includes(entry.hanzi))))]
        .map(({ slug, title, number }) => ({ level, slug, title, number }));
    });
    assert.deepEqual(entry.lessons, references);
    assert.deepEqual(entry.lessonSlugs, references.map(l => l.slug));
    assert.equal(new Set(entry.lessonSlugs).size, entry.lessons.length);
    const primary = lessons[taught[0]].find(l => l.slug === references[0].slug)!;
    // The authored vocabulary sense for 只 is zhǐ “only”; the character gloss also lists the distinct reading zhī.
    const source = (entry.hanzi === "只" ? primary.words : primary.characters).find(c => c.hanzi === entry.hanzi)!;
    assert.equal(entry.pinyin, source.pinyin);
    assert.equal(entry.meaning, source.meaning);
  }
});

test("the HSK 2012 index gives every glyph a single syllabus level", () => {
  const ids = Object.values(characterLabLevelOrder).flat();
  assert.deepEqual(Object.values(characterLabLevelOrder).map(level => level.length), [174, 173, 270, 447, 621, 978]);
  assert.equal(new Set(ids).size, byId.size);
  for (const [level, entries] of Object.entries(characterLabLevelOrder)) {
    for (const id of entries) {
      const entry = byId.get(id)!;
      assert.equal(entry.syllabusLevel, Number(level));
      assert.ok(entry.pinyin && entry.meaning);
    }
  }
});

test("the catalogue provides a radical and real example for each glyph", () => {
  for (const { hanzi, radical, vocabularyExample } of characterLabCatalogue) {
    assert.match(radical ?? "", /^\p{Script=Han}$/u);
    assert.ok(vocabularyExample?.hanzi.includes(hanzi) && vocabularyExample.hanzi !== hanzi);
    assert.ok(vocabularyExample.pinyin && vocabularyExample.meaning);
  }
});

test("exact pinyin outranks prefixes and English while radical and strokes narrow the results", () => {
  const hsk1 = characterLabCatalogue.filter(entry => entry.syllabusLevel === 1);
  assert.deepEqual(searchCharacterLab(hsk1, "ni", "", "").slice(0, 3).map(entry => entry.hanzi), ["你", "年", "九"]);
  assert.deepEqual(searchCharacterLab(hsk1, "ni", "7", "人").map(entry => entry.hanzi), ["你"]);
  assert.equal(searchCharacterLab(hsk1, "nǐ", "", "")[0]?.hanzi, "你");
  assert.equal(searchCharacterLab(hsk1, "dog", "", "")[0]?.hanzi, "狗");
});

test("every glyph is the exact pinned upstream file with one ordered outline and median per stroke", () => {
  const manifest = JSON.parse(read(`${dataDir}/SOURCE.json`).toString());
  assert.equal(manifest.package, "hanzi-writer-data");
  assert.equal(manifest.version, "2.0.1");
  assert.equal(manifest.integrity, "sha512-nbQwM+MaryGoq7pBMIZLCd3lFq03nXuJuwku1+6UbjL58uU+9OULVcMkoNvNuJSoIV7f1bbPRfD4D/LQa5S7qg==");
  const hashes: Record<string, string> = manifest.sha256ByOriginalFilename;
  assert.deepEqual(Object.keys(hashes).sort(), characterLabCatalogue.map(c => `${c.hanzi}.json`).sort());
  assert.deepEqual(readdirSync(dataDir).filter(name => name.endsWith(".json") && name !== "SOURCE.json").sort(),
    characterLabCatalogue.map(c => path.basename(c.strokeDataUrl)).sort());
  for (const c of characterLabCatalogue) {
    assert.equal(c.strokeDataUrl, `/character-lab/strokes/${c.hanzi.codePointAt(0)!.toString(16)}.json`);
    const bytes = read(`public${c.strokeDataUrl}`);
    assert.equal(createHash("sha256").update(bytes).digest("hex"), hashes[`${c.hanzi}.json`]);
    const data: {strokes: string[]; medians: [number,number][][]; radStrokes?: number[]} = JSON.parse(bytes.toString());
    assert.ok(normalizeStrokes(data), `The writing pad must accept ${c.hanzi} from its local URL`);
    assert.ok(Number.isInteger(c.strokeCount) && c.strokeCount > 0);
    assert.equal(data.strokes.length, c.strokeCount);
    assert.equal(data.medians.length, c.strokeCount);
    assert.ok(data.strokes.every(stroke => /^M\s/.test(stroke) && /Z\s*$/i.test(stroke)));
    assert.ok(data.medians.every(median => median.length >= 2 && median.every(point => point.length === 2 && point.every(Number.isFinite))));
    assert.ok((data.radStrokes ?? []).every(i => Number.isInteger(i) && i >= 0 && i < c.strokeCount));
  }
  assert.match(read(`${dataDir}/ARPHICPL.TXT`).toString(), /Copyright \(C\) 1999 Arphic Technology/);
  assert.match(read(`${dataDir}/NOTICE.txt`).toString(), /Make Me a Hanzi/i);
});
