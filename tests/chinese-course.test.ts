import test from 'node:test';
import assert from 'node:assert/strict';
import {
  chineseLessons,
  courseRoadmap,
  courseUnits,
  findChineseLesson,
  findNextChineseLesson,
  gradeExerciseAnswer,
  gradeLessonAnswer,
  gradeSentenceBuilder,
  renderPatternSentence,
} from '../lib/chinese-course';
import {
  completeLessonStep,
  completedLessonSteps,
  readCourseProgress,
} from '../lib/chinese-course-progress';
import {
  annotateChineseWithPinyin,
  checkPinyinTyping,
  detectPinyinTone,
  readSavedWords,
  segmentDialogueTokens,
  splitPinyinTokens,
  toggleSavedWord,
} from '../lib/chinese-tones';
import { resolveCourseAudioUrl } from '../lib/course-audio';

test('course missions have one valid answer and reject wrong or invalid answers', () => {
  for (const lesson of chineseLessons) {
    assert.equal(
      new Set(lesson.steps.map((s) => s.id)).size,
      lesson.steps.length,
    );
    for (const q of lesson.questions) {
      assert.ok(q.answer >= 0 && q.answer < q.options.length);
      assert.ok(gradeLessonAnswer(q, q.answer));
      assert.equal(gradeLessonAnswer(q, NaN), false);
      for (let i = 0; i < q.options.length; i++) {
        assert.equal(gradeLessonAnswer(q, i), i === q.answer);
      }
    }
  }
});

test('device recovery handles corrupt data, duplicate stamps and unknown activities', () => {
  assert.deepEqual(readCourseProgress('broken'), {});
  assert.deepEqual(readCourseProgress('[]'), {});
  assert.deepEqual(readCourseProgress('{"a":["x","x"],"b":null}'), {
    a: ['x'],
  });
  const lesson = chineseLessons[0];
  const original = { other: ['kept'], [lesson.slug]: ['unknown'] };
  const progress = completeLessonStep(lesson, original, lesson.steps[0].id);
  assert.deepEqual(progress.other, ['kept']);
  assert.deepEqual(completedLessonSteps(lesson, progress), [
    lesson.steps[0].id,
  ]);
  assert.deepEqual(
    completeLessonStep(lesson, progress, lesson.steps[0].id),
    progress,
  );
  assert.equal(completeLessonStep(lesson, progress, 'invalid'), progress);
});

test('30-lesson roadmap covers 6 units sequentially and links every ready lesson', () => {
  assert.equal(courseUnits.length, 6);
  assert.equal(courseRoadmap.length, 30);
  assert.equal(new Set(courseRoadmap.map((entry) => entry.slug)).size, 30);

  courseRoadmap.forEach((entry, idx) => {
    assert.equal(entry.number, idx + 1);
    if (entry.status === 'ready') {
      const lesson = findChineseLesson(entry.slug);
      assert.ok(lesson, `Ready roadmap lesson "${entry.slug}" missing`);
      assert.equal(lesson.number, entry.number);
    }
  });

  assert.equal(findNextChineseLesson('your-first-hello')?.number, 2);
  assert.equal(findNextChineseLesson('calendar-club')?.number, 9);
  assert.equal(findNextChineseLesson('weekend-plans')?.number, 11);
  assert.equal(findNextChineseLesson('student-jobs')?.number, 16);
  assert.equal(findNextChineseLesson('food-delivery')?.number, 21);
  assert.equal(findNextChineseLesson('lost-in-conversation')?.number, 26);
  assert.equal(findNextChineseLesson('looking-back'), undefined);
});

test('every playable lesson provides valid payloads for all declared step kinds', () => {
  for (const lesson of chineseLessons) {
    assert.ok(lesson.words.length > 0);
    assert.ok(lesson.dialogue.length > 0);

    if (lesson.texts) {
      assert.ok(lesson.texts.length > 0);
      for (const text of lesson.texts) {
        assert.ok(text.lines.length > 0, `${lesson.slug} text "${text.title}" has no lines`);
      }
    }

    for (const step of lesson.steps) {
      if (step.kind === 'phonetics') {
        assert.ok(
          lesson.phonetics && lesson.phonetics.items.length > 0,
          `${lesson.slug} missing phonetics`,
        );
      }
      if (step.kind === 'grammar') {
        assert.ok(
          lesson.grammar && lesson.grammar.length > 0,
          `${lesson.slug} missing grammar notes`,
        );
        for (const point of lesson.grammar) {
          assert.ok(
            point.examples.length > 0,
            `${lesson.slug} grammar point "${point.id}" missing examples`,
          );
        }
      }
      if (step.kind === 'pattern') {
        assert.ok(lesson.pattern, `${lesson.slug} missing pattern`);
        const rendered = renderPatternSentence(lesson.pattern, {});
        assert.ok(rendered.chinese.length > 0);
        assert.ok(rendered.pinyin.length > 0);
        assert.ok(rendered.english.length > 0);
        assert.equal(/\{[^}]+\}/.test(rendered.chinese), false);
        assert.equal(/\{[^}]+\}/.test(rendered.pinyin), false);
        assert.equal(/\{[^}]+\}/.test(rendered.english), false);
      }
      if (step.kind === 'characters') {
        assert.ok(
          lesson.characters && lesson.characters.length > 0,
          `${lesson.slug} missing characters`,
        );
        for (const ch of lesson.characters) {
          assert.ok(ch.paths.length > 0, `${lesson.slug} char ${ch.hanzi} has no paths`);
        }
      }
      if (step.kind === 'builder') {
        assert.ok(
          lesson.builders && lesson.builders.length > 0,
          `${lesson.slug} missing builders`,
        );
        for (const item of lesson.builders) {
          assert.equal(gradeSentenceBuilder(item, item.answerOrder), true);
          assert.equal(
            gradeSentenceBuilder(item, item.answerOrder.slice(0, -1)),
            false,
          );
          assert.equal(
            gradeSentenceBuilder(item, [...item.answerOrder].reverse()),
            false,
          );
        }
      }
      if (step.kind === 'exercises') {
        assert.ok(
          lesson.exercises && lesson.exercises.length > 0,
          `${lesson.slug} missing exercises`,
        );
        for (const ex of lesson.exercises) {
          assert.ok(
            ex.answer >= 0 && ex.answer < ex.options.length,
            `${lesson.slug} exercise "${ex.id}" has out-of-range answer`,
          );
          assert.equal(gradeExerciseAnswer(ex, ex.answer), true);
          assert.equal(gradeExerciseAnswer(ex, -1), false);
          if (ex.kind === 'listening') {
            assert.ok(ex.audioText, `${lesson.slug} listening exercise "${ex.id}" missing audioText`);
          }
          if (ex.kind === 'dialogue-reply') {
            assert.ok(ex.speakerLine, `${lesson.slug} dialogue exercise "${ex.id}" missing speakerLine`);
          }
        }
      }
      if (step.kind === 'phrases') {
        assert.ok(
          lesson.phrases && lesson.phrases.length > 0,
          `${lesson.slug} missing phrases`,
        );
      }
    }
  }
});

test('tone detection, pinyin typing recall, dialogue word segmentation, and saved words work accurately', () => {
  assert.equal(detectPinyinTone('mā'), 1);
  assert.equal(detectPinyinTone('má'), 2);
  assert.equal(detectPinyinTone('mǎ'), 3);
  assert.equal(detectPinyinTone('mà'), 4);
  assert.equal(detectPinyinTone('ma'), 5);

  const tokens = splitPinyinTokens('Nǐ hǎo!');
  assert.equal(tokens[0]?.tone, 3);
  assert.equal(tokens[2]?.tone, 3);
  assert.equal(tokens[3]?.tone, null);

  assert.deepEqual(checkPinyinTyping('ni3 hao3', 'nǐ hǎo'), { ok: true, exactTones: true });
  assert.deepEqual(checkPinyinTyping('nǐ hǎo', 'nǐ hǎo'), { ok: true, exactTones: true });
  assert.deepEqual(checkPinyinTyping('ni hao', 'nǐ hǎo'), { ok: true, exactTones: false });
  assert.deepEqual(checkPinyinTyping('ni1 hao4', 'nǐ hǎo'), { ok: false, exactTones: false });

  const lesson1 = chineseLessons[0];
  const segs = segmentDialogueTokens('老师，您好！', lesson1.words);
  assert.equal(segs[0]?.word?.hanzi, '老师');
  assert.equal(segs[2]?.word?.hanzi, '您好');

  const saved = toggleSavedWord(readSavedWords('broken'), {
    hanzi: '你好',
    pinyin: 'nǐ hǎo',
    meaning: 'hello',
  });
  assert.equal(saved.length, 1);
  assert.equal(toggleSavedWord(saved, saved[0]).length, 0);

  const helloAudio = resolveCourseAudioUrl('你好', 'female');
  assert.ok(
    helloAudio &&
      (helloAudio.startsWith('/audio/course/f-') ||
        /^https:\/\/res\.cloudinary\.com\/.+\/course-audio\/(?:course-hd\d+-)?f-[a-f0-9]+\.mp3$/.test(helloAudio)),
  );
  const maleLine = resolveCourseAudioUrl('你好！', 'male');
  assert.ok(
    maleLine &&
      (maleLine.startsWith('/audio/course/m-') ||
        /^https:\/\/res\.cloudinary\.com\/.+\/course-audio\/(?:course-hd\d+-)?m-[a-f0-9]+\.mp3$/.test(maleLine)),
  );
  assert.equal(resolveCourseAudioUrl('不存在的测试句子xyz', 'female'), null);

  const ruby = annotateChineseWithPinyin('你好！');
  assert.equal(ruby[0]?.char, '你');
  assert.equal(ruby[0]?.pinyin, 'nǐ');
  assert.equal(ruby[0]?.tone, 3);
  assert.equal(ruby[1]?.char, '好');
  assert.equal(ruby[1]?.pinyin, 'hǎo');
  assert.equal(ruby[2]?.pinyin, null);

  const erhua = annotateChineseWithPinyin('Using 一点儿 to sound warm');
  const erChar = erhua.find(seg => seg.char === '儿');
  assert.equal(erChar?.pinyin, 'r');
  assert.equal(erChar?.tone, 5);

  const authoredErhua = annotateChineseWithPinyin('我想买一点儿水果。', 'Wǒ xiǎng mǎi yìdiǎnr shuǐguǒ.');
  assert.equal(authoredErhua.find(seg => seg.char === '点')?.pinyin, 'diǎn');
  assert.equal(authoredErhua.find(seg => seg.char === '儿')?.pinyin, 'r');
  assert.equal(authoredErhua.find(seg => seg.char === '儿')?.tone, 5);

  const son = annotateChineseWithPinyin('儿子');
  assert.equal(son[0]?.pinyin, 'ér');
  assert.equal(son[0]?.tone, 2);
});
