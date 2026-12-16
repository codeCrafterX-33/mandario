import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {
  chineseLessons,
  hsk1Lessons,
  hsk2Lessons,
  hsk3Lessons,
  hsk4Lessons,
  hsk4Units,
  findChineseLesson,
  findNextChineseLesson,
  resolveCourseTrack,
  gradeSentenceBuilder,
} from '../lib/chinese-course';
import { buildCourseVocabularyEntries, getCourseLessonDecks, parseVocabularyQuery } from '../lib/course-vocabulary';
import { resolveCourseAudioUrl } from '../lib/course-audio';

const read = (filename: string) =>
  JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/course/hsk-4', filename), 'utf8'));
const cjk = (text: string) => text.match(/[\u4e00-\u9fff]/g) ?? [];

test('HSK 4 opens all 20 lessons across 5 units and keeps track navigation isolated', () => {
  const roadmap = hsk4Units.flatMap(unit => unit.lessons);
  assert.equal(roadmap.length, 20);
  assert.equal(hsk4Lessons.length, 20);
  assert.deepEqual(
    roadmap.filter(entry => entry.status === 'ready').map(entry => entry.slug),
    hsk4Lessons.map(lesson => lesson.slug),
  );
  assert.equal(roadmap.filter(entry => entry.status === 'coming-soon').length, 0);
  assert.equal(resolveCourseTrack('hsk-4').id, 'hsk-4');
  hsk4Lessons.forEach((lesson, index) => {
    assert.equal(findChineseLesson(lesson.slug)?.trackId, 'hsk-4');
    assert.equal(findNextChineseLesson(lesson.slug)?.slug, hsk4Lessons[index + 1]?.slug);
  });
  for (const lessons of [chineseLessons, hsk1Lessons, hsk2Lessons, hsk3Lessons]) {
    assert.equal(findNextChineseLesson(lessons.at(-1)!.slug), undefined);
  }
});

test('HSK 4 manifest plans all 600 official headwords and 100 grammar topics; Unit 1 teaches Lessons 1–4', () => {
  const official: string[] = read('official-vocabulary.json');
  const manifest = read('manifest.json');
  const planned: { number: number; vocabulary: string[]; grammarFocus: string[] }[] =
    manifest.units.flatMap((unit: { lessons: unknown[] }) => unit.lessons);
  assert.equal(official.length, 600);
  assert.equal(new Set(official).size, 600);
  const assigned = new Set(planned.flatMap(lesson => lesson.vocabulary));
  assert.deepEqual(official.filter(word => !assigned.has(word)), []);
  const checklist: { grammar: { topic: string; lessons: number[] }[] } = read('source-checklist.json');
  assert.equal(checklist.grammar.length, 100);
  for (const { topic, lessons } of checklist.grammar) {
    assert.ok(lessons.length);
    for (const number of lessons) {
      assert.ok(planned.find(lesson => lesson.number === number)?.grammarFocus.includes(topic));
    }
  }
  const taught = new Set(hsk4Lessons.flatMap(lesson => lesson.words.map(word => word.hanzi)));
  assert.deepEqual(official.filter(word => !taught.has(word)), [], 'All 600 official HSK 4 headwords must be taught');
  for (const lesson of hsk4Lessons) {
    const entry = planned.find(item => item.number === lesson.number)!;
    assert.deepEqual(entry.vocabulary, lesson.words.map(word => word.hanzi));
    assert.deepEqual(entry.grammarFocus, lesson.grammar!.map(point => point.title));
  }
});

test('HSK 4 Unit 1 assessments use only cumulatively taught characters and contain complete, gradable activities', () => {
  const taught = new Set('林安高明');
  for (const lesson of [...hsk1Lessons, ...hsk2Lessons, ...hsk3Lessons]) {
    for (const word of [...lesson.words, ...(lesson.characters ?? [])]) {
      cjk(word.hanzi).forEach(char => taught.add(char));
    }
  }
  for (const lesson of hsk4Lessons) {
    assert.equal(lesson.steps.length, 9);
    assert.equal(new Set(lesson.steps.map(step => step.kind)).size, 9);
    assert.equal(lesson.words.length, 30);
    assert.ok(lesson.goals.length >= 3);
    assert.equal(new Set(lesson.words.map(word => word.hanzi)).size, lesson.words.length);
    for (const word of lesson.words) {
      assert.ok(word.example?.zh && word.example.en && word.example.pinyin);
    }
    assert.equal(lesson.texts!.length, 2);
    assert.ok(lesson.texts!.every(text => text.lines.length >= 4 && text.lines.some(line => line.isLearnerTurn)));
    assert.equal(lesson.grammar!.length, 5);
    assert.ok(lesson.grammar!.every(point => point.summary.length > 30 && point.examples.length >= 2));
    assert.equal(lesson.characters!.length, 4);
    assert.ok(lesson.characters!.every(char => char.paths.length > 0));
    for (const word of [...lesson.words, ...lesson.characters!]) {
      cjk(word.hanzi).forEach(char => taught.add(char));
    }
    for (const field of ['builders', 'exercises', 'questions'] as const) {
      for (const char of cjk(JSON.stringify(lesson[field]))) {
        assert.ok(taught.has(char), `${lesson.slug} ${field}: untaught ${char}`);
      }
    }
    assert.equal(lesson.builders!.length, 4);
    for (const builder of lesson.builders!) {
      assert.equal(new Set(builder.answerOrder).size, builder.answerOrder.length);
      assert.ok(builder.answerOrder.every(index => index >= 0 && index < builder.tokens.length));
      assert.equal(gradeSentenceBuilder(builder, builder.answerOrder), true);
      assert.equal(gradeSentenceBuilder(builder, [...builder.answerOrder].reverse()), false);
    }
    assert.equal(lesson.exercises!.length, 6);
    assert.equal(new Set(lesson.exercises!.map(exercise => exercise.kind)).size, 3);
    assert.equal(lesson.questions.length, 6);
    for (const question of [...lesson.exercises!, ...lesson.questions]) {
      assert.ok(Number.isInteger(question.answer) && question.answer >= 0 && question.answer < question.options.length);
      assert.equal(new Set(question.options.map(option => option.text)).size, question.options.length);
      assert.ok(question.options.every(option => option.explanation.length > 10));
    }
    assert.equal(lesson.phonetics!.tipAudioText, lesson.phonetics!.tipBody);
  }
});

test('HSK 4 vocabulary decks, Cloudinary audio manifest, and query parsing work cleanly', async () => {
  const { collectTrackClips } = await import('../scripts/generate-hsk-course-audio.mjs');
  const manifest: Record<string, string> = read('audio-manifest.json');
  const clips: { role: 'female' | 'male'; text: string }[] = collectTrackClips('hsk-4');
  assert.ok(clips.length >= 350);
  assert.equal(Object.keys(manifest).filter(key => !key.startsWith('dialogue:')).length, clips.length);
  for (const { role, text } of clips) {
    const url = manifest[`${role}:${text}`];
    assert.match(url ?? '', /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/.*mandario\/course-audio\/hsk-4\/(?:hsk4-.*|word-gemini-[a-f0-9]{24})\.mp3$/);
    assert.equal(resolveCourseAudioUrl(text, role, 'hsk-4'), url);
  }
  const entries = buildCourseVocabularyEntries('hsk-4');
  assert.equal(entries.length, 600);
  assert.ok(entries.every(entry => entry.hskLevel === 4 && entry.trackId === 'hsk-4' && sourceAudioUrl(entry.audioUrl)?.includes('/hsk-4/')));
  assert.deepEqual(getCourseLessonDecks('hsk-4').map(deck => deck.number), Array.from({ length: 20 }, (_, i) => i + 1));
  assert.deepEqual(parseVocabularyQuery({ track: 'hsk-4', lesson: '20' }), { track: 'hsk-4', lesson: 20, level: undefined });
  assert.equal(parseVocabularyQuery({ track: 'hsk-4', lesson: '21' }).lesson, undefined);
});

function sourceAudioUrl(url: string | null) {
  return url?.startsWith("/api/audio/vocabulary?")
    ? new URL(url, "https://mandario.test").searchParams.get("clip")
    : url;
}
