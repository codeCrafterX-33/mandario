import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  allCourseLessons,
  chineseLessons,
  courseTracks,
  findChineseLesson,
  findNextChineseLesson,
  gradeExerciseAnswer,
  gradeLessonAnswer,
  gradeSentenceBuilder,
  hsk1Lessons,
  hsk1Units,
  resolveCourseTrack,
} from "../lib/chinese-course";
import { annotateChineseWithPinyin, checkPinyinTyping, splitPinyinTokens } from "../lib/chinese-tones";
import { resolveCourseAudioUrl } from "../lib/course-audio";

const ROOT = path.resolve(import.meta.dirname, "..");

function extractCjkChars(text: string): string[] {
  return text.match(/[\u4e00-\u9fff]/g) ?? [];
}

test("Mandario HSK 1 track defines 3 units, 12 syllabus lessons, and 12 complete live lessons", () => {
  assert.equal(hsk1Units.length, 3);
  assert.equal(hsk1Units.reduce((sum, u) => sum + u.lessons.length, 0), 12);
  assert.equal(hsk1Lessons.length, 12);
  assert.deepEqual(
    hsk1Lessons.map((l) => l.slug),
    [
      "hsk1-first-connections",
      "hsk1-people-and-places",
      "hsk1-cafe-and-numbers",
      "hsk1-dates-and-time",
      "hsk1-family-and-age",
      "hsk1-around-the-neighborhood",
      "hsk1-shopping-and-fruit",
      "hsk1-skills-and-languages",
      "hsk1-daily-routine",
      "hsk1-weather-and-seasons",
      "hsk1-getting-around",
      "hsk1-completed-days",
    ],
  );
  assert.equal(resolveCourseTrack("hsk-1").id, "hsk-1");
  assert.equal(resolveCourseTrack(undefined).id, "elementary-1");
});

test("Elementary track stays intact and tracks remain isolated for next-lesson navigation", () => {
  assert.ok(chineseLessons.length >= 15);
  assert.equal(allCourseLessons.length, chineseLessons.length + hsk1Lessons.length);
  assert.equal(courseTracks["elementary-1"].lessons.length, chineseLessons.length);
  assert.equal(findChineseLesson("your-first-hello")?.trackId, "elementary-1");
  assert.equal(findChineseLesson("hsk1-first-connections")?.trackId, "hsk-1");
  assert.equal(findNextChineseLesson("hsk1-first-connections")?.slug, "hsk1-people-and-places");
  assert.equal(findNextChineseLesson("hsk1-cafe-and-numbers")?.slug, "hsk1-dates-and-time");
  assert.equal(findNextChineseLesson("hsk1-around-the-neighborhood")?.slug, "hsk1-shopping-and-fruit");
  assert.equal(findNextChineseLesson("hsk1-daily-routine")?.slug, "hsk1-weather-and-seasons");
  assert.equal(findNextChineseLesson("hsk1-completed-days"), undefined);
});

test("Every HSK 1 lesson has complete 9-step structure and reviewed explanations on all options", () => {
  for (const lesson of hsk1Lessons) {
    assert.equal(lesson.steps.length, 9);
    assert.ok(lesson.goals.length >= 3);
    assert.ok(lesson.words.length >= 15);
    assert.ok((lesson.grammar?.length ?? 0) >= 3);
    assert.ok(lesson.pattern);
    assert.ok((lesson.texts?.length ?? 0) >= 2);
    assert.ok((lesson.characters?.length ?? 0) >= 4);
    assert.ok((lesson.builders?.length ?? 0) >= 4);
    assert.ok((lesson.exercises?.length ?? 0) >= 6);
    assert.equal(lesson.questions.length, 6);

    for (const ex of lesson.exercises ?? []) {
      assert.ok(ex.answer >= 0 && ex.answer < ex.options.length);
      assert.equal(gradeExerciseAnswer(ex, ex.answer), true);
      for (const opt of ex.options) {
        assert.ok(opt.explanation.trim().length > 5, `Missing explanation in ${ex.id}`);
      }
    }

    for (const q of lesson.questions) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
      assert.equal(gradeLessonAnswer(q, q.answer), true);
      for (const opt of q.options) {
        assert.ok(opt.explanation.trim().length > 5, `Missing explanation in ${q.id}`);
      }
    }
  }
});

test("HSK 1 builders, exercises, and checkpoints only use cumulative taught characters", () => {
  const taughtChars = new Set<string>(["林", "安", "高", "明"]);

  for (const lesson of hsk1Lessons) {
    for (const word of lesson.words) {
      extractCjkChars(word.hanzi).forEach((ch) => taughtChars.add(ch));
    }
    for (const ch of lesson.characters ?? []) {
      extractCjkChars(ch.hanzi).forEach((c) => taughtChars.add(c));
    }

    const checkText = (label: string, text?: string) => {
      if (!text) return;
      for (const ch of extractCjkChars(text)) {
        assert.ok(
          taughtChars.has(ch),
          `Untaught character "${ch}" found in ${lesson.slug} (${label}): ${text}`,
        );
      }
    };

    for (const b of lesson.builders ?? []) {
      b.tokens.forEach((t) => checkText(`builder:${b.id}`, t.zh));
      b.acceptedTexts?.forEach((t) => checkText(`builder-alt:${b.id}`, t));
    }
    for (const ex of lesson.exercises ?? []) {
      checkText(`ex:${ex.id}:before`, ex.sentenceBefore);
      checkText(`ex:${ex.id}:after`, ex.sentenceAfter);
      checkText(`ex:${ex.id}:audio`, ex.audioText);
      checkText(`ex:${ex.id}:speaker`, ex.speakerLine);
      ex.options.forEach((o) => checkText(`ex:${ex.id}:opt`, o.text));
    }
    for (const q of lesson.questions) {
      checkText(`q:${q.id}:chinese`, q.chinese);
      q.options.forEach((o) => checkText(`q:${q.id}:opt`, o.text));
    }
  }
});

test("Tone marks, Pinyin typing alternatives, and Sentence Builder alternatives work accurately", () => {
  // Tone placement sanity on HSK 1 words
  for (const lesson of hsk1Lessons) {
    for (const word of lesson.words) {
      const tokens = splitPinyinTokens(word.pinyin);
      assert.ok(tokens.length > 0, `Empty pinyin tokens for ${word.hanzi}`);
    }
  }

  // Accepted Pinyin sandhi & u:/v normalization
  const nihao = hsk1Lessons[0].words.find((w) => w.hanzi === "你好")!;
  assert.deepEqual(checkPinyinTyping("ni3 hao3", nihao.pinyin, nihao.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });
  assert.deepEqual(checkPinyinTyping("ni2 hao3", nihao.pinyin, nihao.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });

  const bukeqi = hsk1Lessons[0].words.find((w) => w.hanzi === "不客气")!;
  assert.deepEqual(checkPinyinTyping("bu2 ke4 qi5", bukeqi.pinyin, bukeqi.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });
  assert.deepEqual(checkPinyinTyping("bu4 ke4 qi4", bukeqi.pinyin, bukeqi.acceptedPinyin), {
    ok: true,
    exactTones: true,
  });
  assert.deepEqual(checkPinyinTyping("nu:3", "nǚ"), { ok: true, exactTones: true });

  // Sentence builder alternative word orders
  const niceMeet = hsk1Lessons[0].builders!.find((b) => b.id === "hsk1-l1-b-nice-meet")!;
  assert.equal(gradeSentenceBuilder(niceMeet, [0, 1, 2, 3]), true);
  assert.equal(gradeSentenceBuilder(niceMeet, [2, 3, 0, 1]), true);
  assert.equal(gradeSentenceBuilder(niceMeet, [1, 0, 2, 3]), false);

  const tomorrowPlan = hsk1Lessons[2].builders!.find((b) => b.id === "hsk1-l3-b-tomorrow-plan")!;
  assert.equal(gradeSentenceBuilder(tomorrowPlan, [0, 1, 2, 3]), true);
  assert.equal(gradeSentenceBuilder(tomorrowPlan, [1, 0, 2, 3]), true);

  // Standalone particle ruby pinyin vs. multi-character compounds
  const tipSegments = annotateChineseWithPinyin("Never keep 了 with past 没");
  const leSeg = tipSegments.find((s) => s.char === "了");
  assert.deepEqual(leSeg, { char: "了", pinyin: "le", tone: 5 });

  const liaojieSegments = annotateChineseWithPinyin("了解");
  assert.deepEqual(liaojieSegments[0], { char: "了", pinyin: "liǎo", tone: 3 });
});

test("Every HSK 1 lesson audio clip resolves to a non-empty generated MP3 file", () => {
  for (const lesson of hsk1Lessons) {
    const clips: Array<[string, "female" | "male"]> = [];
    lesson.words.forEach((w) => {
      clips.push([w.hanzi, "female"]);
      if (w.example?.zh) clips.push([w.example.zh, "female"]);
    });
    lesson.phonetics?.items.forEach((i) => clips.push([i.chinese, "female"]));
    if (lesson.phonetics?.tipAudioText) clips.push([lesson.phonetics.tipAudioText, "female"]);
    lesson.texts?.forEach((t) =>
      t.lines.forEach((line, idx) => clips.push([line.chinese, idx % 2 === 1 ? "male" : "female"])),
    );
    lesson.exercises?.forEach((ex) => {
      if (ex.audioText) clips.push([ex.audioText, "female"]);
      if (ex.speakerLine) clips.push([ex.speakerLine, "female"]);
    });

    for (const [text, role] of clips) {
      const url = resolveCourseAudioUrl(text, role, "hsk-1");
      assert.ok(url, `Missing HSK 1 audio for ${role}:${text}`);
      const filename = path.basename(url);
      const fullPath = path.join(ROOT, "public", "audio", "hsk-1", filename);
      if (url.startsWith("https://res.cloudinary.com/")) {
        assert.ok(url.endsWith(".mp3"), `Expected MP3 URL for ${role}:${text}, got ${url}`);
        if (fs.existsSync(fullPath)) {
          assert.ok(fs.statSync(fullPath).size > 200, `Empty MP3 file ${fullPath}`);
        }
      } else {
        assert.ok(url.startsWith("/audio/hsk-1/"), `Unexpected HSK 1 audio path for ${role}:${text}: ${url}`);
        assert.ok(fs.existsSync(fullPath) && fs.statSync(fullPath).size > 200, `Missing MP3 file ${fullPath}`);
      }
    }
  }
});
