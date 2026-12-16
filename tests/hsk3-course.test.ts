import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import sharp from 'sharp';
import { chineseLessons, hsk1Lessons, hsk2Lessons, hsk3Lessons, hsk3Units, findChineseLesson, findNextChineseLesson, resolveCourseTrack, gradeSentenceBuilder } from '../lib/chinese-course';
import { resolveCourseAudioUrl } from '../lib/course-audio';
import { buildCourseVocabularyEntries, getCourseLessonDecks, parseVocabularyQuery } from '../lib/course-vocabulary';
import { annotateChineseWithPinyin } from '../lib/chinese-tones';

const read = (filename: string) => JSON.parse(fs.readFileSync(path.join(process.cwd(), 'content/course/hsk-3', filename), 'utf8'));
const cjk = (text: string) => text.match(/[\u4e00-\u9fff]/g) ?? [];

test('HSK 3 opens all twelve complete lessons and navigation stays within the track', () => {
  const roadmap = hsk3Units.flatMap(unit => unit.lessons);
  assert.equal(roadmap.length, 12);
  assert.equal(hsk3Lessons.length, 12);
  assert.deepEqual(roadmap.filter(entry => entry.status === 'ready').map(entry => entry.slug), hsk3Lessons.map(lesson => lesson.slug));
  assert.ok(roadmap.every(entry => entry.status === 'ready'));
  assert.equal(resolveCourseTrack('hsk-3').id, 'hsk-3');
  hsk3Lessons.forEach((lesson, index) => {
    assert.equal(findChineseLesson(lesson.slug)?.trackId, 'hsk-3');
    assert.equal(findNextChineseLesson(lesson.slug)?.slug, hsk3Lessons[index + 1]?.slug);
  });
  for (const lessons of [chineseLessons, hsk1Lessons, hsk2Lessons]) assert.equal(findNextChineseLesson(lessons.at(-1)!.slug), undefined);
});

test('Completed HSK 3 teaches all 300 planned headwords and every assigned grammar topic', () => {
  const official: string[] = read('official-vocabulary.json');
  const manifest = read('manifest.json');
  const planned: {number: number; vocabulary: string[]; grammarFocus: string[]}[] = manifest.units.flatMap((unit: {lessons: unknown[]}) => unit.lessons);
  assert.equal(official.length, 300);
  assert.equal(new Set(official).size, 300);
  const assigned = new Set(planned.flatMap(lesson => lesson.vocabulary));
  assert.deepEqual(official.filter(word => !assigned.has(word)), []);
  const checklist: {grammar: {topic: string; lessons: number[]}[]} = read('source-checklist.json');
  for (const {topic, lessons} of checklist.grammar) {
    assert.ok(lessons.length);
    for (const number of lessons) assert.ok(planned.find(lesson => lesson.number === number)?.grammarFocus.includes(topic));
  }
  const taught = new Set(hsk3Lessons.flatMap(lesson => lesson.words.map(word => word.hanzi)));
  assert.deepEqual(official.filter(word => !taught.has(word)), [], 'All official headwords must be taught in the completed level');
  for (const lesson of hsk3Lessons) {
    const entry = planned.find(entry => entry.number === lesson.number)!;
    assert.deepEqual(entry.vocabulary, lesson.words.map(word => word.hanzi));
    assert.deepEqual(entry.grammarFocus, lesson.grammar!.map(point => point.title));
  }
});

test('HSK 3 assessments use only cumulatively taught characters and contain complete, gradable activities', () => {
  const taught = new Set('林安高明');
  for (const lesson of [...hsk1Lessons, ...hsk2Lessons]) for (const word of [...lesson.words, ...(lesson.characters ?? [])]) cjk(word.hanzi).forEach(char => taught.add(char));
  for (const lesson of hsk3Lessons) {
    assert.equal(lesson.steps.length, 9);
    assert.equal(new Set(lesson.steps.map(step => step.kind)).size, 9);
    assert.ok(lesson.words.length >= 20 && lesson.goals.length >= 3);
    assert.equal(new Set(lesson.words.map(word => word.hanzi)).size, lesson.words.length);
    assert.equal(lesson.texts!.length, 2);
    assert.ok(lesson.texts!.every(text => text.lines.length >= 4 && text.lines.some(line => line.isLearnerTurn)));
    assert.ok(lesson.grammar!.length >= 4 && lesson.grammar!.every(point => point.summary.length > 30 && point.examples.length >= 2));
    assert.equal(lesson.characters!.length, 4);
    assert.ok(lesson.characters!.every(char => char.paths.length > 0));
    for (const word of [...lesson.words, ...lesson.characters!]) cjk(word.hanzi).forEach(char => taught.add(char));
    for (const field of ['builders', 'exercises', 'questions'] as const) for (const char of cjk(JSON.stringify(lesson[field]))) assert.ok(taught.has(char), `${lesson.slug} ${field}: untaught ${char}`);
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

test('All HSK 3 playback combinations have independent published recordings and lesson decks', async () => {
  const { collectTrackClips } = await import('../scripts/generate-hsk-course-audio.mjs');
  const manifest: Record<string, string> = read('audio-manifest.json');
  const clips: {role: 'female' | 'male'; text: string}[] = collectTrackClips('hsk-3');
  assert.ok(clips.length > 250);
  assert.equal(Object.keys(manifest).filter(key => !key.startsWith('dialogue:')).length, clips.length);
  for (const {role, text} of clips) {
    const url = manifest[`${role}:${text}`];
    assert.match(url ?? '', /^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\/.*mandario\/course-audio\/hsk-3\/(?:hsk3-.*|word-gemini-[a-f0-9]{24})\.mp3$/);
    assert.equal(resolveCourseAudioUrl(text, role, 'hsk-3'), url);
  }
  const entries = buildCourseVocabularyEntries('hsk-3');
  assert.equal(entries.length, hsk3Lessons.reduce((sum, lesson) => sum + lesson.words.length, 0));
  assert.ok(entries.every(entry => entry.hskLevel === 3 && entry.trackId === 'hsk-3' && sourceAudioUrl(entry.audioUrl)?.includes('/hsk-3/')));
  assert.deepEqual(getCourseLessonDecks('hsk-3').map(deck => deck.number), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.deepEqual(parseVocabularyQuery({track: 'hsk-3', lesson: '4'}), {track: 'hsk-3', lesson: 4, level: undefined});
  assert.equal(parseVocabularyQuery({track: 'hsk-3', lesson: '13'}).lesson, undefined);
});

test('Every HSK 3 word retains its original example and archived illustrations stay intact', async () => {
  for (const lesson of hsk3Lessons) for (const word of lesson.words) {
    assert.ok(word.example?.zh && word.example.en && word.example.pinyin);
  }
  // Illustrations are retained for possible lesson artwork, not required on word cards.
  const directory = path.join(process.cwd(), 'public/images/mandario/course/hsk-3');
  const assets = fs.readdirSync(directory).filter(name => name.endsWith('.webp'));
  assert.equal(assets.length, 18);
  for (const name of assets) {
    const file = fs.readFileSync(path.join(directory, name));
    assert.ok(file.length < 100_000);
    const metadata = await sharp(file).metadata();
    assert.equal(metadata.format, 'webp');
    assert.equal(metadata.width, 640);
    assert.equal(metadata.height, 640);
  }
});

test('HSK 3 labels and ruby distinguish 地 manner, 着急, music, and teaching', () => {
  const final = hsk3Lessons[3];
  assert.equal(final.words.find(word => word.hanzi === '地')?.pinyin, 'de');
  assert.equal(final.words.find(word => word.hanzi === '教')?.pinyin, 'jiāo');
  assert.equal(final.words.find(word => word.hanzi === '音乐')?.pinyin, 'yīn yuè');
  assert.equal(hsk3Lessons[0].words.find(word => word.hanzi === '着急')?.pinyin, 'zháo jí');
  for (const text of [...final.grammar!.flatMap(point => point.examples.map(example => ({zh:example.zh,pinyin:example.pinyin}))), ...final.words.map(word => word.example!)]) {
    if (!/(认真|高兴)地/.test(text.zh)) continue;
    const ruby = annotateChineseWithPinyin(text.zh, text.pinyin);
    assert.ok(ruby.filter(segment => segment.char === '地').every(segment => segment.pinyin === 'de'));
  }
});

test('HSK 3 Unit 2 keeps reviewed pronunciation contrasts and varied assessment answer positions', () => {
  const health = hsk3Lessons[4];
  const problems = hsk3Lessons[5];
  const shopping = hsk3Lessons[6];
  assert.equal(shopping.words.find(word => word.hanzi === '长')?.pinyin, 'cháng');
  assert.equal(shopping.words.find(word => word.hanzi === '长大')?.pinyin, 'zhǎng dà');
  const canFind = problems.phonetics!.items.find(item => item.chinese === '找得到')!;
  assert.equal(annotateChineseWithPinyin(canFind.chinese, canFind.pinyin).find(segment => segment.char === '得')?.pinyin, 'de');
  const leave = health.words.find(word => word.hanzi === '请假')!.example!;
  assert.equal(annotateChineseWithPinyin(leave.zh, leave.pinyin).find(segment => segment.char === '假')?.pinyin, 'jià');
  const degree = health.grammar!.flatMap(point => point.examples).find(example => example.zh.includes('舒服得多'))!;
  const degreeRuby = annotateChineseWithPinyin(degree.zh, degree.pinyin);
  assert.equal(degreeRuby.find(segment => segment.char === '得')?.pinyin, 'de');
  assert.equal(degreeRuby.find(segment => segment.char === '服')?.pinyin, 'fu');
  for (const lesson of hsk3Lessons.slice(4)) {
    for (const field of ['questions', 'exercises'] as const) assert.deepEqual([...new Set(lesson[field]!.map(question => question.answer))].sort(), [0, 1, 2]);
  }
});

test('Completed HSK 3 teaches the reviewed grammar through real explanations and examples', () => {
  const topics = [
    /verb \+ 好/, /一…也没/, /那/, /来 \/ 去/, /能不/, /还是 or 或者/,
    /location \+ verb \+ 着/, /又…又/, /verb \+ 着 \+ verb/, /一边…一边/, /越来越/,
    /sentence-final 了/, /越…越/, /duration complements/, /又 or 再/, /比 \+ adjective \+ degree/,
    /得 \/ 不/, /刚 vs 刚才/, /Noun \+ 呢/, /compound directional/, /出来 \/ 起来 \/ 下去/,
    /像…一样/, /跟…一样/, /不如 \/ 没有/, /adjacent numbers/, /quantity \+ 左右/,
    /谁…谁就/, /什么…都/, /想…就/, /极了/, /adjective repetition/,
    /known object: 把/, /把…放在/, /把…到 \/ 给/, /把 \+ complements/, /Negation.*把/,
    /description \+ 得 \+ clause/, /two-syllable verb repetition/, /只要…就/, /不但…而且/, /关于/,
    /object first: 被/, /让 \/ 叫/, /使 \/ 让/, /只有…才/, /除了…以外/,
    /duration continuing/, /repeat the verb/, /差 \+ amount \+ hour/, /为 \/ 为了/, /多么/,
  ];
  const grammar = hsk3Lessons.flatMap(lesson => lesson.grammar ?? []);
  for (const topic of topics) assert.ok(grammar.some(point => topic.test(point.title) && point.summary.length > 30 && point.examples.length >= 2), `Untaught source grammar: ${topic}`);
  const comparisons = hsk3Lessons[4].grammar!.find(point => point.title.startsWith('How much more'))!;
  for (const marker of ['一点儿','一些','得多','多了']) assert.ok(comparisons.examples.some(example => example.zh.includes(marker)), `Missing taught comparison form: ${marker}`);
});

function sourceAudioUrl(url: string | null) {
  return url?.startsWith("/api/audio/vocabulary?")
    ? new URL(url, "https://mandario.test").searchParams.get("clip")
    : url;
}
