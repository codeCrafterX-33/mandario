import assert from 'node:assert/strict';
import { test } from 'node:test';
import { courseTracks, hskTrackIds } from '../lib/chinese-course';
import { summarizeCourseLesson, summarizeCourseTrack } from '../lib/course-preview';
import { completedLessonSteps } from '../lib/chinese-course-progress';

test('shelf previews keep display and progress data without the lesson content', () => {
  const lessons = courseTracks['hsk-6'].lessons;
  const previews = lessons.map(summarizeCourseLesson);
  const original = lessons[0];
  const preview = previews[0];
  assert.equal(preview.wordCount, original.words.length);
  assert.equal(preview.questionCount, original.questions.length);
  assert.deepEqual(preview.goals, original.goals);
  assert.equal(preview.subtitle, original.subtitle);
  const progress = { [original.slug]: [original.steps[0].id, 'not-a-real-step'] };
  assert.deepEqual(completedLessonSteps(preview, progress), completedLessonSteps(original, progress));
  assert.ok(!('words' in preview || 'questions' in preview || 'listeningEpisodes' in preview));
  assert.ok(Buffer.byteLength(JSON.stringify(previews)) < 50000);
});

test('library cards count ready and planned lessons from each catalog track', () => {
  const tracks = hskTrackIds.map(id => courseTracks[id]);
  const cards = tracks.map(summarizeCourseTrack);
  for (const [i, card] of cards.entries()) {
    assert.equal(card.readyLessons, tracks[i].lessons.length);
    assert.equal(card.totalLessons, tracks[i].units.flatMap(unit => unit.lessons).length);
    assert.equal(card.unitCount, tracks[i].units.length);
    assert.equal('lessons' in card || 'units' in card, false);
  }
  assert.ok(cards[4].readyLessons > 0 && cards[5].readyLessons > 0);
  assert.ok(Buffer.byteLength(JSON.stringify(cards)) < 3000);
});
