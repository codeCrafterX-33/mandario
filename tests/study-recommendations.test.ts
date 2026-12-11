import assert from 'node:assert/strict';
import { test } from 'node:test';
import { examPracticeAction } from '../lib/exam-practice';
import { chooseStudyAction } from '../lib/study-next-action';
import { allCourseLessons, courseTrackList } from '../lib/chinese-course';
import { findCourseResume } from '../lib/course-resume';
import { listeningEpisodeHref, listeningEpisodes } from '../lib/listening-curriculum';

const lesson = allCourseLessons.find(item => item.trackId === 'hsk-2' && item.number === 1)!;
const firstLesson = { title: lesson.title, detail: 'HSK 2', action: 'Start lesson', href: `/learn/${lesson.slug}` };
const updatedAt = new Date('2026-12-10T10:00:00Z');
const lessonRow = { lessonSlug: lesson.slug, completedSteps: [lesson.steps[0].id], updatedAt };
const listening = {
  ...firstLesson,
  action: 'Continue listening',
  href: '/learn/hsk/listening?track=hsk-2&episode=2',
  updatedAt: new Date('2026-12-10T11:00:00Z'),
};
const vocabulary = {
  ...firstLesson,
  action: 'Review vocabulary',
  href: '/vocabulary?due=1&track=hsk-2',
  updatedAt: new Date('2026-12-10T09:00:00Z'),
};

test('one recommendation follows the freshest unfinished activity', () => {
  const resume = findCourseResume([lessonRow], allCourseLessons, courseTrackList)!;
  const choices = { lesson: { resume, updatedAt }, listening, vocabulary, firstLesson };
  assert.equal(chooseStudyAction(choices).href, listening.href);
  assert.equal(chooseStudyAction({ ...choices, listening: null }).href, resume.href);
  assert.equal(chooseStudyAction({ ...choices, lesson: null, listening: null }).href, vocabulary.href);
  assert.equal(chooseStudyAction({ ...choices, lesson: null, listening: null, vocabulary: null }).href, firstLesson.href);
});

test('a due deck takes precedence over automatically starting the next lesson', () => {
  const completed = { ...lessonRow, completedSteps: lesson.steps.map(step => step.id) };
  const resume = findCourseResume([completed], allCourseLessons, courseTrackList)!;
  assert.equal(resume.action, 'Start next lesson');
  assert.equal(chooseStudyAction({ lesson: { resume, updatedAt }, listening: null, vocabulary, firstLesson }).href, vocabulary.href);
});

test('a saved Listening Lab destination uses the episode order of its own level', () => {
  const episode = listeningEpisodes.filter(episode => episode.trackId === 'hsk-6')[1];
  assert.equal(listeningEpisodeHref(episode.trackId, episode.id), '/learn/hsk/listening?track=hsk-6&episode=2');
});

test('results link same-level listening and a verified missed grammar pattern', () => {
  const grammar = { section: 'GRAMMAR', status: 'incorrect', question: '怎么说 “2:00”？' } as const;
  const missedListening = { section: 'LISTENING', status: 'incorrect', question: 'Audio prompt' } as const;
  assert.equal(examPracticeAction(6, [missedListening])?.href, '/learn/hsk/listening?track=hsk-6');
  assert.equal(examPracticeAction(1, [grammar, { ...missedListening, status: 'correct' }])?.href,
    '/learn/hsk1-dates-and-time?activity=hsk1-l4-grammar');
  assert.equal(examPracticeAction(2, [{ ...grammar, question: 'Unmapped grammar' }])?.href,
    '/learn/revision/mandario/hsk-2');
});

test('blank, self-reviewed, and unclassified answers do not imply a specific weakness', () => {
  assert.equal(examPracticeAction(4, [
    { section: 'LISTENING', status: 'unanswered', question: 'Audio prompt' },
    { section: 'WRITING', status: 'review', question: 'Writing prompt' },
    { section: 'READING', status: 'incorrect', question: 'Reading prompt' },
  ]), null);
});
