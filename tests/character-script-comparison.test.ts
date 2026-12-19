import { characterRecording } from "../lib/character-audio";
import { vocabularyPlaybackUrl } from "../lib/r2-vocabulary";
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { characterLabCatalogue } from "../lib/character-lab-corpus";
import { getScriptComparison, checkComparisonGuide } from "../lib/character-script-comparison";

const read = (path: string) => readFileSync(path, "utf8");
const get = (glyph: string) => characterLabCatalogue.find(c => c.hanzi === glyph)!;

test("the selected word wins; alternate readings and unknown words are never auto-converted", () => {
  const car = get("车");
  const comparison = getScriptComparison(car, "火车站")!;
  assert.deepEqual(comparison.forms.map(f => [f.hanzi, f.strokeCount]), [["车", 4], ["車", 7]]);
  assert.deepEqual(comparison.examples.map(e => e.traditional), ["火車站"]);
  assert.equal(comparison.examples[0].pinyin, "huǒchēzhàn");
  assert.equal(getScriptComparison({...car, pinyin:"jū"}), null);
  assert.equal(getScriptComparison(get("见"), "发现"), null);
  assert.equal(getScriptComparison(get("车"), "马车"), null);
  assert.equal(getScriptComparison(get("里"), "公里"), null);
  assert.equal(getScriptComparison(get("人")), null);
  assert.equal(getScriptComparison(get("大"), "大夫"), null, "a mismatched dà lesson must not teach dài");
  assert.equal(getScriptComparison({...get("大"), pinyin: "dài"}, "大夫")!.examples[0].pinyin, "dàifu");
  const contexts = getScriptComparison(get("大"))!;
  assert.equal(contexts.forms.length, 0, "same shape, no fake alternative or duplicate stroke grid");
  assert.equal(contexts.examples.find(e=>e.simplified === "大学")?.pinyin, "dàxué");
  assert.equal(contexts.examples.find(e=>e.simplified === "大学")?.audio, undefined);
  assert.equal(contexts.examples.find(e=>e.simplified === "大夫")?.pinyin, "dàifu");
});

test("all comparisons use exact independent guides and exact whole-word recordings", () => {
  const folder = "public/character-lab/";
  const source = JSON.parse(read(folder + "traditional/SOURCE.json"));
  const existing = JSON.parse(read(folder + "strokes/SOURCE.json"));
  assert.equal(source.integrity, existing.integrity);
  assert.match(read(folder + "traditional/NOTICE.txt"), /Arphic/);
  const recordings = ["hsk-1","hsk-2","hsk-4","elementary-1"].map(track =>
    JSON.parse(read("content/course/" + track + "/audio-manifest.json")));
  for (const glyph of "国们里书买会说写电气车开见问没学大") {
    const c = getScriptComparison(get(glyph))!;
    assert.ok(c?.examples.length, glyph);
    for (const form of c.forms) {
      const bytes = readFileSync("public" + form.strokeDataUrl);
      const manifest = form.hanzi === glyph ? existing : source;
      assert.equal(createHash("sha256").update(bytes).digest("hex"), manifest.sha256ByOriginalFilename[form.hanzi + ".json"]);
      const data = JSON.parse(bytes.toString());
      assert.equal(data.strokes.length, form.strokeCount);
      assert.deepEqual(checkComparisonGuide(data, form.strokeCount), data);
      assert.throws(() => checkComparisonGuide(data, form.strokeCount + 1));
      assert.throws(() => checkComparisonGuide({...data, medians: []}, form.strokeCount));
      assert.throws(() => checkComparisonGuide({...data, medians: data.medians.map(() => [[1,2], [3,NaN]])}, form.strokeCount));
    }
    for (const example of c.examples) {
      assert.ok(example.simplified.includes(glyph));
      if (c.forms.length) assert.ok(example.traditional.includes(c.forms[1].hanzi));
      if (example.audio) assert.ok(characterRecording(example.simplified, example.pinyin) === example.audio || recordings.some(map => vocabularyPlaybackUrl(map["female:" + example.simplified] ?? "") === example.audio), example.simplified);
    }
  }
});

test("the compact native fallback map still matches the exact designated course recordings", () => {
  const designated = [
    ["电", "打电话", "hsk-1"], ["车", "开车", "hsk-1"], ["说", "说话", "hsk-2"],
    ["里", "里边", "elementary-1"], ["书", "书店", "elementary-1"],
    ["会", "开会", "elementary-1"], ["大", "大学生", "elementary-1"],
  ] as const;
  let fallbackCount = 0;
  for (const [glyph, word, track] of designated) {
    const example = getScriptComparison(get(glyph), word)?.examples.find(entry => entry.simplified === word);
    assert.ok(example, word);
    const recording = characterRecording(word, example.pinyin);
    if (!recording) fallbackCount++;
    const manifest = JSON.parse(read(`content/course/${track}/audio-manifest.json`));
    const fallback = manifest[`female:${word}`];
    assert.ok(fallback, word);
    assert.equal(example.audio, recording ?? vocabularyPlaybackUrl(fallback), word);
  }
  assert.ok(fallbackCount > 0, "exercise the exact course URL fallback, not only word recording overrides");
});
