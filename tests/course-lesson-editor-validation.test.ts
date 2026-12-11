import assert from 'node:assert/strict';
import test from 'node:test';
import { allCourseLessons, courseTracks, type ChineseLesson } from '../lib/chinese-course';
import { parseCourseLessonDraft } from '../lib/course-lesson-editor-validation';

const base = courseTracks['hsk-1'].lessons[0];

test('all bundled lessons including the attached listening episodes round trip as complete valid editor payloads', () => {
  for (const lesson of allCourseLessons) {
    const copy = JSON.parse(JSON.stringify(lesson));
    const parsed = parseCourseLessonDraft(copy, { previous: lesson });
    assert.equal(parsed.ok, true, `${lesson.slug}: ${!parsed.ok && parsed.errors.join('; ')}`);
    if (parsed.ok) assert.deepEqual(parsed.lesson, copy);
  }
});

test('invalid identity, unsafe references, incomplete activities and incorrect answer keys explain what to fix', () => {
  const changes: [string, (lesson: ChineseLesson) => void][] = [
    ['title', l => { l.title = ''; }],
    ['slug', l => { l.slug = 'revision'; }],
    ['unitNumber', l => { l.unitNumber = 200; }],
    ['number', l => { l.slug = 'another-lesson-at-same-position'; }],
    ['words', l => { l.words[0].image = {src: '/images/mandario/course/hsk-2/missing.webp', alt:'A word'}; }],
    ['words', l => { l.words[0].image = {src: 'https://example.invalid/illustration.webp', alt:'A word'}; }],
    ['words', l => { Object.assign(l.words[0], {sourceUrl: 'irrelevant'}); }],
    ['steps', l => { l.steps[1].id = l.steps[0].id; }],
    ['steps', l => { l.steps[0].kind = 'unknown' as never; }],
    ['phonetics', l => { delete l.phonetics; }],
    ['characters', l => { l.characters![0].paths = ['not a path']; }],
    ['characters', l => { l.characters![0].paths = ['M1']; }],
    ['builders', l => { l.builders![0].answerOrder = [999]; }],
    ['exercises', l => { l.exercises![0].answer = -1; }],
    ['questions', l => { l.questions[0].answer = 47; }],
  ];
  for (const [path, change] of changes) {
    const lesson = structuredClone(base);
    change(lesson);
    const result = parseCourseLessonDraft(lesson);
    assert.ok(!result.ok && result.errors.some(e => e.includes(path)), path);
  }
});

test('editing content does not invalidate existing learner progress IDs or silently change the assigned episode', () => {
  for (const change of [
    (l:ChineseLesson) => { l.steps[0].id = 'changed-id'; },
    (l:ChineseLesson) => { l.slug = 'renamed-slug'; },
    (l:ChineseLesson) => { l.steps[0].kind = 'words'; },
  ]) {
    const lesson = structuredClone(base); change(lesson);
    assert.equal(parseCourseLessonDraft(lesson, {previous:base}).ok, false);
  }
  const withAudio = structuredClone(allCourseLessons.find(l => l.listening)!);
  withAudio.listening!.title = 'Replaced recording';
  assert.equal(parseCourseLessonDraft(withAudio).ok, false);
  assert.equal(parseCourseLessonDraft({...base, title:'A new title'}, {previous:base}).ok, true);
});
