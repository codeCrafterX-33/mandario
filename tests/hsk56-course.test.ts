import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { courseTracks, findChineseLesson, findNextChineseLesson, gradeSentenceBuilder } from '../lib/chinese-course';
import { resolveCourseAudioUrl } from '../lib/course-audio';
import { buildCourseVocabularyEntries, parseVocabularyQuery } from '../lib/course-vocabulary';
import { collectTrackClips } from '../scripts/generate-hsk-course-audio.mjs';

for (const [trackId, plannedLessons, headwords] of [['hsk-5', 36, 1300], ['hsk-6', 40, 2500]] as const) {
  const read = (file: string) => JSON.parse(readFileSync(`content/course/${trackId}/${file}`, 'utf8'));
  const level = Number(trackId.slice(-1));

  test(`${trackId} syllabus, published lesson links, and vocabulary decks agree`, () => {
    const { units, lessons } = courseTracks[trackId];
    const roadmap = units.flatMap(unit => unit.lessons);
    assert.deepEqual(roadmap.map(lesson => lesson.number), Array.from({ length: plannedLessons }, (_, index) => index + 1));
    assert.equal(new Set(roadmap.map(lesson => lesson.slug)).size, plannedLessons);
    assert.deepEqual(roadmap.filter(lesson => lesson.status === 'ready').map(lesson => lesson.slug), lessons.map(lesson => lesson.slug));
    assert.equal(new Set<string>(read('official-vocabulary.json')).size, headwords);
    assert.ok(lessons.length > 0);
    const entries = buildCourseVocabularyEntries(trackId);
    assert.equal(entries.length, lessons.reduce((count, lesson) => count + lesson.words.length, 0));
    for (const [index, lesson] of lessons.entries()) {
      assert.equal(findChineseLesson(lesson.slug), lesson);
      assert.equal(findNextChineseLesson(lesson.slug)?.slug, lessons[index + 1]?.slug);
      assert.deepEqual(parseVocabularyQuery({ track: trackId, lesson: String(lesson.number) }), { track: trackId, level: undefined, lesson: lesson.number });
      assert.ok(entries.some(entry => entry.hskLevel === level && entry.lessonSlug === lesson.slug && sourceAudioUrl(entry.audioUrl)?.includes(`/${trackId}/`)));
    }
    for (const lesson of roadmap.filter(item => item.status === 'coming-soon')) {
      assert.equal(findChineseLesson(lesson.slug), undefined);
    }
  });

  test(`${trackId} authored activities have feedback and resolve their own published recordings`, () => {
    for (const lesson of courseTracks[trackId].lessons) {
      assert.deepEqual(lesson.steps.map(step => step.kind), ['words', 'grammar', 'dialogue', 'builder', 'exercises', 'writing', 'challenge']);
      assert.ok(lesson.words.every(word => word.pinyin && word.meaning && word.example?.zh.includes(word.hanzi) && word.example.en));
      assert.ok(lesson.grammar?.every(point => point.examples.length >= 2));
      assert.ok(lesson.texts?.some(text => text.lines.some(line => line.isLearnerTurn)));
      assert.ok(lesson.builders?.every(item => gradeSentenceBuilder(item, item.answerOrder)));
      const { writing } = lesson;
      assert.ok(writing?.model && writing.checklist.length >= 3);
      if (trackId === 'hsk-6') assert.ok(writing.source);
      if (lesson.slug === 'hsk6-integrated-hsk6-review') {
        assert.deepEqual(writing.timeLimits, { readingSeconds: 600, writingSeconds: 2100 });
        const sourceLength = (writing.source?.match(/\p{Script=Han}/gu) ?? []).length;
        assert.ok(sourceLength >= 900 && sourceLength <= 1150, 'The timed source should be a full-length passage');
      }
      const target = writing.expectation.match(/(\d+)\s*[–-]\s*(\d+) Chinese characters/);
      if (target) {
        const count = (writing.model.match(/\p{Script=Han}/gu) ?? []).length;
        assert.ok(
          count >= Number(target[1]) && count <= Number(target[2]),
          `${lesson.slug} model has ${count} Chinese characters, expected ${target[1]}–${target[2]}`,
        );
      }
      for (const item of [...(lesson.exercises ?? []), ...lesson.questions]) {
        assert.ok(item.options[item.answer]?.explanation);
        assert.equal(new Set(item.options.map(option => option.text)).size, item.options.length);
      }
    }
    const manifest = read('audio-manifest.json');
    for (const { text, role } of collectTrackClips(trackId)) {
      const url = manifest[`${role}:${text}`];
      assert.match(url ?? '', /^https:\/\/res\.cloudinary\.com\/.+\/video\/upload\//);
      assert.ok(url.includes(`/${trackId}/`));
      assert.equal(resolveCourseAudioUrl(text, role, trackId), url);
    }
  });
}

function sourceAudioUrl(url: string | null) {
  return url?.startsWith("/api/audio/vocabulary?")
    ? new URL(url, "https://mandario.test").searchParams.get("clip")
    : url;
}
