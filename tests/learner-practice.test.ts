import assert from 'node:assert/strict';
import test from 'node:test';
import { courseTracks, hskTrackIds } from '../lib/chinese-course';
import { placementStages } from '../lib/course-practice';
import { placementDecision } from '../lib/placement';
import { recentReviewLesson, quickReviewItems } from '../lib/quick-review';
import { listeningEpisodes } from '../lib/listening-curriculum';
import { speakingChallenge } from '../lib/speaking-challenge';
import { scoreExamAttempt } from '../lib/exam-scoring';
import type { ExamQuestion } from '../lib/exam-questions';
import { hskReadiness } from '../lib/hsk-readiness';
import { canRetryQuestion, isRetryDue } from '../lib/exam-review-practice';

test('placement uses three standalone exercises per level with one correct answer and reachable lessons', () => {
  const stages = placementStages();
  assert.deepEqual(stages.map(stage => stage.trackId), hskTrackIds);
  for (const stage of stages) {
    assert.equal(stage.items.length, 3);
    for (const item of stage.items) {
      assert.match(item.sentence, /＿＿/);
      assert.equal(item.choices.filter(option => option.correct).length, 1);
      assert.ok(courseTracks[stage.trackId].lessons.some(lesson => lesson.slug === item.slug));
    }
  }
  assert.equal(placementDecision([true, false]), 'ask');
  assert.equal(placementDecision([true, false, true]), 'advance');
  assert.equal(placementDecision([false, false]), 'start-here');
});

test('a quick review mixes at most three due words and a lesson exercise, with fresh starter practice across courses', () => {
  const lesson = courseTracks['hsk-2'].lessons[1];
  const due = ['房子', '工作', '身体', '时间'].map((hanzi, i) => ({
    hanzi, id: String(i), hskLevel: 2, english: ['house', 'work', 'body', 'time'][i], dueAt: '2026-12-10T08:00:00.000Z',
  }));
  const items = quickReviewItems(lesson, due, 22000);
  assert.equal(items.length, 4);
  assert.deepEqual(items.slice(0, 3).map(item => item.choices[item.answer]), due.slice(0, 3).map(word => word.english));
  assert.equal(items[3].kind, 'Grammar');
  assert.equal(items[3].id, lesson.slug);
  for (const track of Object.values(courseTracks)) {
    const starter = quickReviewItems(track.lessons[0], [], 22000);
    assert.equal(starter.length, 4);
    assert.ok(starter.every(item => !item.dueAt && item.choices[item.answer]));
  }
});

test('the grammar recap prefers a studied pattern over a newer lesson with no completed activities', () => {
  const [first, second] = courseTracks['hsk-3'].lessons;
  const grammar = first.steps.find(step => step.kind === 'grammar')!;
  const visits = [{ lessonSlug: second.slug, completedSteps: [] }, { lessonSlug: first.slug, completedSteps: [grammar.id] }];
  assert.equal(recentReviewLesson(visits)?.slug, first.slug);
  assert.equal(recentReviewLesson(visits.slice(0, 1))?.slug, second.slug);
  assert.equal(recentReviewLesson([]), undefined);
});

test('every speaking challenge uses an existing clip from a different speaker for the example', () => {
  for (const episode of listeningEpisodes) {
    const task = speakingChallenge(episode);
    assert.ok(task, episode.id);
    assert.ok(episode.lineAudioKeys[task.cue] && episode.lineAudioKeys[task.example]);
    assert.notEqual(episode.lines[task.cue][0], episode.lines[task.example][0]);
  }
});

const q: ExamQuestion = { id: 1, databaseId: 'q1', section: 'READING', question: 'Choose', options: ['A', 'B'],
  correctAnswer: 0, explanation: 'A fits.', audioUrl: null, englishTranslation: null, pinyin: null };
const writing: ExamQuestion = { ...q, id: 2, databaseId: 'w2', section: 'WRITING', presentation: { number: 2, part: 'Write', responseMode: 'TEXT_REVIEW' } };

test('retry eligibility includes flagged objective items and keeps writing for self-review', () => {
  const { questions } = scoreExamAttempt([q, writing], { 1: 0, 2: '你好' });
  assert.equal(canRetryQuestion(questions[0], []), false);
  assert.equal(canRetryQuestion(questions[0], [1]), true);
  assert.equal(canRetryQuestion(questions[1], [2]), false);
  const now = new Date('2026-12-12T00:00:00Z');
  assert.ok(isRetryDue(undefined, now) && isRetryDue({ nextReviewAt: now }, now));
  assert.equal(isRetryDue({ nextReviewAt: new Date(now.getTime() + 1) }, now), false);
  assert.equal(isRetryDue({ nextReviewAt: null }, now), false);
});

test('readiness weights different mock sizes and keeps reviewed, pending and unanswered writing distinct', () => {
  const secondReading = { ...q, id: 3, databaseId: 'q3' };
  const mocks = [
    { id: 'a', title: 'Mock A', review: scoreExamAttempt([q, writing], { 1: 0, 2: '你好' }), practice: new Map([['w2', { nextReviewAt: null }]]) },
    { id: 'b', title: 'Mock B', review: scoreExamAttempt([q, writing, secondReading], { 1: 1, 2: '周末见' }), practice: new Map() },
    { id: 'c', title: 'Mock C', review: scoreExamAttempt([writing], {}), practice: new Map() },
  ];
  const result = hskReadiness(mocks);
  assert.equal(result.skills[0].total, 0);
  const reading = result.skills[1];
  assert.equal(reading.correct, 1);
  assert.equal(reading.total, 3);
  assert.deepEqual(reading.history.map(item => item.percent), [100, 0]);
  assert.deepEqual(result.writing, { reviewed: 1, pending: 1, unanswered: 1, nextWriting: '/results/b?question=2#question-2' });
});
