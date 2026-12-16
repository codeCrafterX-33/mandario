import assert from "node:assert/strict";
import {test} from "node:test";
import {allCourseLessons} from "../lib/chinese-course";
import {characterLabCatalogue} from "../lib/character-lab-corpus";
import {lessonCharacterDrills} from "../lib/lesson-character-drills";
import {breakDownPinyin, syllableReadings} from "../lib/pinyin-syllable";

const parts = (raw: string) => {
  const item = breakDownPinyin(raw);
  return item && [item.initial, item.final, item.tone];
};

test("Mandarin digraphs are one initial and the marked tone is preserved", () => {
  assert.deepEqual(parts("zhōng"), ["zh", "ong", 1]);
  assert.deepEqual(parts("shuǐ"), ["sh", "uei", 3]);
  assert.deepEqual(parts("chu\u0304"), ["ch", "u", 1]);
  assert.deepEqual(parts("LǛ"), ["l", "ü", 4]);
  assert.deepEqual(parts("mié"), ["m", "ie", 2]);
  assert.deepEqual(parts("chou2"), ["ch", "ou", 2]);
});

test("y and w indicate spelling, not a consonant initial; hidden ü stays distinct from u", () => {
  assert.deepEqual(parts("wǒ"), ["", "uo", 3]);
  assert.deepEqual(parts("yǎn"), ["", "ian", 3]);
  assert.deepEqual(parts("yǐng"), ["", "ing", 3]);
  assert.deepEqual(parts("wēng"), ["", "ueng", 1]);
  assert.deepEqual(parts("yuè"), ["", "üe", 4]);
  assert.deepEqual(parts("yǔ"), ["", "ü", 3]);
  assert.deepEqual(parts("xué"), ["x", "üe", 2]);
  assert.deepEqual(parts("jùn"), ["j", "ün", 4]);
  assert.deepEqual(parts("nǔ"), ["n", "u", 3]);
  assert.deepEqual(parts("nǚ"), ["n", "ü", 3]);
  assert.deepEqual(parts("nu:3"), ["n", "ü", 3]);
  assert.deepEqual(parts("nve4"), ["n", "üe", 4]);
  assert.match(breakDownPinyin("qù")!.note ?? "", /ü/);
});

test("contracted finals, written apical i and vowel-less interjections are identified", () => {
  assert.deepEqual(parts("liù"), ["l", "iou", 4]);
  assert.deepEqual(parts("lùn"), ["l", "uen", 4]);
  assert.deepEqual(parts("shì"), ["sh", "i", 4]);
  assert.match(breakDownPinyin("shì")!.note ?? "", /different/);
  assert.deepEqual(parts("ér"), ["", "er", 2]);
  assert.deepEqual(parts("ńg"), ["", "ng", 2]);
  assert.deepEqual(parts("ǹg"), ["", "ng", 4]);
  assert.deepEqual(parts("m\u0304"), ["", "m", 1]);
  assert.deepEqual(parts("ê\u0301"), ["", "ê", 2]);
  assert.deepEqual(parts("huār"), ["h", "ua+r", 1]);
  assert.match(breakDownPinyin("huār")!.note ?? "", /ending/);
});

test("neutral tone is not a fifth pitch contour; unexplained fragments are not invented", () => {
  for (const raw of ["men","men0","men5"]) assert.deepEqual(parts(raw), ["m", "en", 5]);
  for (const invalid of ["", "Long vowel", "ni hao", "xī'ān", "nǐhǎo", "lüé4", "wúò", "gǔo", "xi3ang", "qang", "r", "？", "ǘn3"]) {
    assert.equal(parts(invalid), null, invalid);
  }
});

test("multiple readings use only explicit authored alternatives, in order", () => {
  assert.deepEqual(syllableReadings("cháng / zhǎng").map(({syllable, initial, tone}) => [syllable, initial, tone]),
    [["cháng", "ch", 2], ["zhǎng", "zh", 3]]);
  assert.deepEqual(syllableReadings("guò / guo").map(({tone}) => tone), [4,5]);
  assert.deepEqual(syllableReadings("dài / dài / 不明").map(({syllable}) => syllable), ["dài"]);
  assert.deepEqual(syllableReadings("hóng huā").map(({syllable}) => syllable), []);
});

test("all bundled character entries and current lesson drill readings can be broken down", () => {
  for (const entry of characterLabCatalogue) assert.ok(syllableReadings(entry.pinyin).length, entry.hanzi + " " + entry.pinyin);
  for (const lesson of allCourseLessons) {
    const drills = lessonCharacterDrills(lesson);
    const prompts = [...drills.set?.prompts ?? [], ...Object.values(drills.words).flatMap(row => row.prompts)];
    for (const {id,pinyin} of prompts) {
      const expected = new Set(pinyin.split("/").map(item => item.trim().normalize("NFC")));
      assert.equal(syllableReadings(pinyin).length, expected.size, [lesson.slug, id, pinyin].join(" "));
    }
  }
});
