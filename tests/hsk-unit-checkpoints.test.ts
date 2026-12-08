import assert from "node:assert/strict";
import test from "node:test";
import { QuestionSection } from "../generated/prisma/enums";
import {
  findHskUnitCheckpointBySlug,
  getHskUnitCheckpointForLesson,
  hskUnitCheckpoints,
} from "../lib/hsk-unit-checkpoints";

test("HSK 1 Unit 1–3 checkpoints have valid structure, answers, and Cloudinary DragonHD audio", () => {
  assert.deepEqual(
    hskUnitCheckpoints.filter(cp => cp.hskLevel === 1).map((cp) => cp.slug),
    [
      "hsk-1-unit-1-checkpoint",
      "hsk-1-unit-2-checkpoint",
      "hsk-1-unit-3-checkpoint",
    ],
  );

  for (const cp of hskUnitCheckpoints.filter(cp => cp.hskLevel === 1)) {
    assert.equal(cp.hskLevel, 1);
    assert.equal(cp.duration, 5);
    assert.equal(cp.price, 0);
    assert.equal(cp.allowPinyinToggle, true);
    assert.equal(cp.questions.length, 12);

    const listeningCount = cp.questions.filter(
      (q) => q.section === QuestionSection.LISTENING,
    ).length;
    assert.equal(listeningCount, 4, `${cp.slug} should have 4 LISTENING questions`);

    for (const q of cp.questions) {
      assert.ok(q.questionText.trim().length > 0);
      assert.ok(q.pinyin.trim().length > 0);
      assert.ok(q.explanation.trim().length > 0);
      assert.ok(q.optionA.trim().length > 0);
      assert.ok(q.optionB.trim().length > 0);
      assert.ok(q.optionC.trim().length > 0);
      assert.ok(q.optionD.trim().length > 0);
      assert.ok(["A", "B", "C", "D"].includes(q.correctAnswer));

      if (q.section === QuestionSection.LISTENING) {
        assert.ok(
          q.audioUrl?.startsWith("https://res.cloudinary.com/") &&
            q.audioUrl.endsWith(".mp3"),
          `Missing Cloudinary MP3 URL for ${cp.slug}: ${q.audioText}`,
        );
      }
    }
  }
});

test("checkpoint lookup helpers map end-of-unit HSK 1 lessons accurately", () => {
  assert.equal(
    getHskUnitCheckpointForLesson("hsk-1", 4)?.slug,
    "hsk-1-unit-1-checkpoint",
  );
  assert.equal(
    getHskUnitCheckpointForLesson("hsk-1", 8)?.slug,
    "hsk-1-unit-2-checkpoint",
  );
  assert.equal(
    getHskUnitCheckpointForLesson("hsk-1", 12)?.slug,
    "hsk-1-unit-3-checkpoint",
  );
  assert.equal(getHskUnitCheckpointForLesson("hsk-1", 1), null);
  assert.equal(getHskUnitCheckpointForLesson("elementary-1", 4), null);
  assert.equal(
    findHskUnitCheckpointBySlug("hsk-1-unit-2-checkpoint")?.unitNumber,
    2,
  );
});

test('HSK 2 checkpoints are complete, cumulative, published, and isolated from HSK 1', async () => {
  const { hsk1Lessons, hsk2Lessons } = await import('../lib/chinese-course');
  const { resolveCourseAudioUrl } = await import('../lib/course-audio');
  const checkpoints = hskUnitCheckpoints.filter(cp => cp.hskLevel === 2);
  assert.equal(checkpoints.length, 3);
  for (const cp of checkpoints) {
    assert.equal(cp.slug, `hsk-2-unit-${cp.unitNumber}-checkpoint`);
    assert.equal(cp.duration, 5);
    assert.equal(cp.price, 0);
    assert.equal(cp.questions.length, 12);
    assert.equal(cp.allowPinyinToggle, true);
    assert.equal(getHskUnitCheckpointForLesson('hsk-2', cp.endLessonNumber)?.slug, cp.slug);
    assert.notEqual(getHskUnitCheckpointForLesson('hsk-1', cp.endLessonNumber)?.slug, cp.slug);
    for (const section of [QuestionSection.LISTENING, QuestionSection.READING, QuestionSection.GRAMMAR]) assert.equal(cp.questions.filter(q => q.section === section).length, 4);
    const taught = new Set(['林','安','高','明']);
    for (const lesson of [...hsk1Lessons, ...hsk2Lessons.filter(l => l.number <= cp.endLessonNumber)]) for (const word of [...lesson.words, ...(lesson.characters ?? [])]) for (const char of word.hanzi) taught.add(char);
    assert.equal(new Set(cp.questions.map(q => q.questionText)).size, 12);
    for (const q of cp.questions) {
      const choices = [q.optionA,q.optionB,q.optionC,q.optionD];
      assert.equal(new Set(choices).size, 4);
      assert.ok(['A','B','C','D'].includes(q.correctAnswer));
      assert.ok(q.explanation.length > 25 && q.pinyin.length > 0);
      for (const char of JSON.stringify(q).match(/[\u4e00-\u9fff]/g) ?? []) assert.ok(taught.has(char), `${cp.slug}: untaught ${char}`);
      if (q.section === QuestionSection.LISTENING) {
        assert.ok(q.audioText);
        assert.match(q.audioUrl ?? '', /res\.cloudinary\.com\/.*\/course-audio\/hsk-2\//);
        assert.equal(q.audioUrl, resolveCourseAudioUrl(q.audioText, 'female', 'hsk-2'));
      } else assert.equal(q.audioUrl, null);
    }
  }
  assert.equal(getHskUnitCheckpointForLesson('hsk-2', 9), null);
});

test('HSK 3 checkpoints are cumulative, use intermediate categories, and preserve cloze blanks', async () => {
  const {hsk1Lessons,hsk2Lessons,hsk3Lessons}=await import('../lib/chinese-course');
  const {getHskCheckpointCategory}=await import('../lib/hsk-unit-checkpoints');
  const checkpoints=hskUnitCheckpoints.filter(cp=>cp.hskLevel===3);
  assert.equal(checkpoints.length,3);
  for(const cp of checkpoints){
    assert.equal(cp.slug,`hsk-3-unit-${cp.unitNumber}-checkpoint`);
    assert.equal(cp.categorySlug,'hsk-3-4');
    assert.equal(getHskCheckpointCategory(cp.hskLevel).slug,cp.categorySlug);
    assert.equal(cp.duration,5);assert.equal(cp.price,0);assert.equal(cp.questions.length,12);
    assert.equal(getHskUnitCheckpointForLesson('hsk-3',cp.endLessonNumber)?.slug,cp.slug);
    assert.notEqual(getHskUnitCheckpointForLesson('hsk-2',cp.endLessonNumber)?.slug,cp.slug);
    for(const section of [QuestionSection.LISTENING,QuestionSection.READING,QuestionSection.GRAMMAR])assert.equal(cp.questions.filter(q=>q.section===section).length,4);
    assert.equal(new Set(cp.questions.map(q=>q.questionText)).size,12);
    assert.deepEqual([...new Set(cp.questions.map(q=>q.correctAnswer))].sort(),['A','B','C','D']);
    const taught=new Set(['林','安','高','明']);
    for(const lesson of [...hsk1Lessons,...hsk2Lessons,...hsk3Lessons.filter(l=>l.number<=cp.endLessonNumber)])for(const word of [...lesson.words,...(lesson.characters??[])])for(const char of word.hanzi)taught.add(char);
    for(const q of cp.questions){
      assert.equal(new Set([q.optionA,q.optionB,q.optionC,q.optionD]).size,4);
      assert.ok(q.explanation.length>25&&q.pinyin.length>0);
      for(const char of JSON.stringify(q).match(/[\u4e00-\u9fff]/g)??[])assert.ok(taught.has(char),`${cp.slug}: untaught ${char}`);
      if(q.section===QuestionSection.GRAMMAR){assert.ok(q.questionText.includes('___'));assert.ok(q.pinyin.includes('___'),'Pinyin must preserve the cloze gap');}
      if(q.section===QuestionSection.LISTENING){assert.ok(q.audioText);assert.match(q.audioUrl??'',/res\.cloudinary\.com\/.*\/course-audio\/hsk-3\//);}else assert.equal(q.audioUrl,null);
    }
  }
  assert.equal(getHskUnitCheckpointForLesson('hsk-3',9),null);
});

test('HSK 1 & HSK 2 checkpoints provide optionPinyin for all CJK options and never leak HSK 1 listening transcripts', () => {
  for (const cp of hskUnitCheckpoints.filter((c) => c.hskLevel === 1 || c.hskLevel === 2)) {
    for (const q of cp.questions) {
      const opts = [q.optionA, q.optionB, q.optionC, q.optionD];
      const hasCjkOption = opts.some((opt) => /[\u4e00-\u9fff]/.test(opt));
      if (hasCjkOption) {
        assert.ok(
          q.presentation?.optionPinyin?.length === 4,
          `${cp.slug}: missing presentation.optionPinyin for "${q.questionText}"`,
        );
        opts.forEach((opt, idx) => {
          if (/[\u4e00-\u9fff]/.test(opt)) {
            assert.ok(
              q.presentation!.optionPinyin![idx].trim().length > 0,
              `${cp.slug}: empty optionPinyin for "${opt}"`,
            );
          }
        });
      }
      if (cp.hskLevel === 1 && q.section === QuestionSection.LISTENING) {
        assert.match(
          q.pinyin,
          /^Tīng lùyīn/i,
          `${cp.slug}: HSK 1 listening pinyin must match the Chinese question stem, not the audio script`,
        );
      }
    }
  }
});
