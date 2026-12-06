import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listeningEpisodes } from '../lib/listening-curriculum';
import { listeningContentVersion, mergeListeningProgress, parseListeningSubmission } from '../lib/listening-progress';

const episode = listeningEpisodes[0];
const base = {
  attemptId: '11111111-1111-4111-8111-111111111111', episodeId: episode.id,
  contentVersion: listeningContentVersion(episode), firstAnswers: [] as number[], nextQuestion: 0,
};

test('listening submissions validate canonical questions and reject stale content', () => {
  assert.deepEqual(parseListeningSubmission(base), base);
  for (const invalid of [
    { ...base, attemptId: 'not-an-id' }, { ...base, episodeId: 'unknown' },
    { ...base, contentVersion: 'old' }, { ...base, firstAnswers: [999] },
    { ...base, firstAnswers: [null] }, { ...base, nextQuestion: 1 },
    { ...base, firstAnswers: [0, 0, 0] },
  ]) assert.throws(() => parseListeningSubmission(invalid));
});

test('listening scores come from first answers and cannot be changed by a retry', () => {
  const answers = episode.questions.map(question => question.answer);
  const incoming = { ...base, firstAnswers: answers, nextQuestion: answers.length, correctCount: 999 };
  const merged = mergeListeningProgress(null, incoming);
  assert.equal(merged.correctCount, answers.length);
  assert.equal(merged.questionCount, answers.length);
  assert.throws(() => mergeListeningProgress(merged, {
    ...incoming, firstAnswers: [(answers[0] + 1) % episode.questions[0].options.length, answers[1]],
  }), /already been saved differently/);
});

test('late partial saves cannot rewind progress or remove earlier first answers', () => {
  const full = { ...base, firstAnswers: episode.questions.map(question => question.answer), nextQuestion: episode.questions.length };
  const saved = mergeListeningProgress(null, full);
  assert.deepEqual(mergeListeningProgress(saved, base), saved);
  assert.deepEqual(mergeListeningProgress(saved, { ...base, firstAnswers: full.firstAnswers.slice(0, 1) }), saved);
});
