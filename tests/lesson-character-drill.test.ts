import assert from "node:assert/strict";
import test from "node:test";
import { allCourseLessons, courseTracks } from "../lib/chinese-course";
import { characterLabCatalogue } from "../lib/character-lab-corpus";
import { lessonCharacterDrills } from "../lib/lesson-character-drills";
import { drillParams, drillHref, parseDrill, resolveDrill, lessonReturnHref } from "../lib/character-drill";
import { getSafeAuthRedirect } from "../lib/auth-redirect";

const first = courseTracks["hsk-1"].lessons[0];
const byId = new Map(characterLabCatalogue.map(item => [item.id, item]));

test("each bundled lesson yields an ordered drill of up to five registered characters, not a daily review", () => {
  for (const lesson of allCourseLessons) {
    const drills = lessonCharacterDrills(lesson);
    assert.ok(drills.set, lesson.slug);
    const params = drillParams(lesson.slug, drills.set);
    const drill = resolveDrill(params, lesson, drills);
    assert.ok(drill, lesson.slug);
    const ids = drill.prompts.map(p => p.id);
    assert.ok(ids.length >= 1 && ids.length <= 5);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.every(id => byId.has(id)));
    const targets = lesson.characters;
    if (targets?.length) {
      assert.deepEqual(drill.prompts, targets.map(c => ({id:c.hanzi, pinyin:c.pinyin, meaning:c.meaning})));
      assert.equal(drill.activity, lesson.steps.find(step => step.kind === "characters")?.id);
    } else {
      assert.equal(drill.activity, lesson.steps.find(step => step.kind === "words")?.id);
      assert.ok(lesson.words[0].hanzi.startsWith(ids[0]) || !drills.words[lesson.words[0].hanzi]);
    }
    for (const [word, exercise] of Object.entries(drills.words)) {
      assert.ok(exercise.prompts.every(p => byId.has(p.id)));
      const link = drillParams(lesson.slug, exercise, word);
      assert.deepEqual(resolveDrill(link, lesson, drills)?.prompts, exercise.prompts);
      assert.deepEqual(exercise.prompts.map(p => p.id), [...new Set(word)]);
    }
  }
});

test("word drills keep the authored reading and meaning, do not mix in a glyph’s other sense or unsupported outlines", () => {
  const lesson = {...first, words: [
    {...first.words[0], hanzi:"银行", pinyin:"yín háng", meaning:"bank"},
    {...first.words[0], hanzi:"你们", pinyin:"nǐmen", meaning:"you (plural)"},
    {...first.words[0], hanzi:"爸爸", pinyin:"bà ba", meaning:"father"},
    {...first.words[0], hanzi:"饭馆", pinyin:"fànguǎn", meaning:"restaurant"},
    {...first.words[0], hanzi:"谢谢", pinyin:"xiè", meaning:"thanks"},
    {...first.words[0], hanzi:"你好龘", pinyin:"nǐ hǎo dá", meaning:"unknown"},
  ]};
  const {words} = lessonCharacterDrills(lesson);
  assert.equal(words.银行.prompts[1].pinyin, "háng");
  assert.match(words.银行.prompts[1].meaning, /bank/);
  assert.equal(words.你们.prompts[1].pinyin, "men");
  assert.deepEqual(words.爸爸.prompts.map(p=>p.id), ["爸"]);
  assert.deepEqual(words.饭馆.prompts.map(p=>p.pinyin), ["fàn", "guǎn"]);
  assert.equal(words.谢谢, undefined);
  assert.equal(words.你好龘, undefined);
});

test("drill links contain only the immutable, public exercise key, and a local starting mode", () => {
  const drills = lessonCharacterDrills(first);
  const params = drillParams(first.slug, drills.words.你好, "你好");
  assert.equal(params.drill, "v1.trace.word.你好");
  const path = drillHref({...params, ...{userId:"secret", progress:"private", returnTo:"https://other.test"}}, "memory");
  assert.equal(path, "/learn/characters?lesson=hsk1-first-connections&drill=" + encodeURIComponent("v1.memory.word.你好"));
  assert.equal(getSafeAuthRedirect(path), path);
  const drill = resolveDrill(Object.fromEntries(new URL(path, "https://example.test").searchParams), first, drills);
  assert.ok(drill);
  assert.equal(drill.mode, "memory");
  assert.equal(lessonReturnHref(drill), "/learn/" + first.slug + "?activity=" + first.steps.find(s=>s.kind==="words")!.id + "&word=" + encodeURIComponent("你好") + "#word-" + encodeURIComponent("你好"));
  assert.equal(drillHref(params), "/learn/characters?lesson=" + first.slug + "&drill=" + encodeURIComponent(params.drill));
});

test("unknown versions, malformed IDs, stale lesson contents or a different source cannot launch a partial or substitute drill", () => {
  const drills = lessonCharacterDrills(first);
  const params = drillParams(first.slug, drills.set!);
  for (const drill of ["", "v2.trace.set.人你好我", "v1.trace.set.人你你", "v1.write.set.人", "v1.trace.set.人你好我气见", ["v1.trace.set.人你好我"]]) {
    assert.equal(parseDrill({lesson:first.slug, drill}), null);
  }
  assert.equal(parseDrill({...params, lesson:"//bad.test"}), null);
  assert.equal(resolveDrill({...params, drill:"v1.trace.set.我好你人"}, first, drills), null);
  assert.equal(resolveDrill({...params, drill:"v1.trace.word.银行"}, first, drills), null);
  assert.equal(resolveDrill(params, {...first,slug:"other"}, drills), null);
  assert.equal(resolveDrill(params, first, undefined), null);
});
