import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyListening, emptyAssistance, emptySpeaking, mergePlayedRanges, playedRatio } from '../lib/listening-measurement';
import { mergeListeningMeasurement, parseListeningSubmission, listeningContentVersion, type ListeningSubmission } from '../lib/listening-progress';
import { listeningEpisodes } from '../lib/listening-curriculum';
const episode = listeningEpisodes[0];
const input = () => ({ attemptId: '11111111-1111-4111-8111-111111111111', episodeId: episode.id, contentVersion: listeningContentVersion(episode), firstAnswers: episode.questions.map(q => q.answer), nextQuestion: episode.questions.length, measurementVersion: 1 as const, listeningMeta: {...emptyListening(), playedRatio: .9, normalRatio: .9, checkStarted: true}, assistanceMeta: emptyAssistance(), speakingMeta: emptySpeaking() });
test('playback coverage counts unique ranges and does not fill seek gaps', () => {
  let ranges = mergePlayedRanges([], [0, 3], 10);
  ranges = mergePlayedRanges(ranges, [0, 3], 10);
  ranges = mergePlayedRanges(ranges, [8, 10], 10);
  assert.equal(playedRatio(ranges, 10), .5);
  assert.deepEqual(mergePlayedRanges(ranges, [2, 9], 10), [[0, 10]]);
});
test('only measured independent checks receive an independent score', () => {
  assert.equal(mergeListeningMeasurement(null, input(), 2, true, false).independentScore, 2);
  assert.equal(mergeListeningMeasurement(null, input(), 2, true, true).independentScore, null);
  for (const flag of ['skippedAudio','assistedBeforeCheck','repeated'] as const) {
    const value = input(); value.listeningMeta[flag] = true;
    assert.equal(mergeListeningMeasurement(null, value, 2, true, false).independentScore, null);
  }
  assert.equal(mergeListeningMeasurement({firstAnswers: [], measurementVersion: null}, input(), 2, true, false).measurementVersion, null);
});
test('review and speaking retries merge idempotently without changing completed listening conditions', () => {
  const value = input();
  const stored = {...mergeListeningMeasurement(null, value, 2, true, false), firstAnswers:value.firstAnswers};
  value.listeningMeta.assistedBeforeCheck = true;
  value.speakingMeta.recordedLines = [0];
  value.assistanceMeta.correctedQuestions = [0];
  const once = mergeListeningMeasurement(stored, value, 2, true, false);
  const twice = mergeListeningMeasurement({...once, firstAnswers:value.firstAnswers}, value, 2, true, false);
  assert.deepEqual(twice, once);
  assert.equal(twice.independentScore, 2);
  assert.deepEqual(twice.speakingMeta.recordedLines, [0]);
});
test('invalid metrics and unmeasured answer additions cannot inflate independent results', () => {
  const value = input(); value.speakingMeta.recordedLines = [999];
  assert.throws(() => parseListeningSubmission(value));
  const valid = input();
  const stored = {...mergeListeningMeasurement(null, valid, 0, false, false), firstAnswers:[]};
  const legacy: ListeningSubmission = { ...valid };
  delete legacy.measurementVersion;
  delete legacy.listeningMeta;
  assert.equal(mergeListeningMeasurement(stored, legacy, 2, true, false).independentScore, null);
});
