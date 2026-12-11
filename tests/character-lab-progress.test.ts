import test from 'node:test';
import assert from 'node:assert/strict';
import {
  characterWritingStorageKey, createCharacterWritingSession, getWritingRetryIds, isWritingReviewDue,
  parseCharacterWritingProgress, recordCharacterWritingOutcome, serializeCharacterWritingProgress,
  type CharacterWritingProgress,
} from '../lib/character-lab-progress';

const start = Date.UTC(2026, 0, 1);
const day = 86_400_000;
const record = recordCharacterWritingOutcome;

test('writing progress stays in a versioned, account-specific key; no guest storage', () => {
  assert.equal(characterWritingStorageKey(null), null);
  assert.equal(characterWritingStorageKey('   '), null);
  assert.match(characterWritingStorageKey('learner:a')!, /v1/);
  assert.notEqual(characterWritingStorageKey('learner:a'), characterWritingStorageKey('learner'));
  assert.notEqual(characterWritingStorageKey('learner:a'), characterWritingStorageKey('learner:a '));
});

test('unaided writing advances through spaced reviews, not repeated same-day attempts', () => {
  const initial = record({}, '人', 'unaided', start);
  assert.equal(initial.人.nextReviewAt, start + day);
  const early = record(initial, '人', 'unaided', start + 1000);
  assert.equal(early.人.attempts, 2);
  assert.equal(early.人.unaidedStreak, 1);
  assert.equal(early.人.nextReviewAt, initial.人.nextReviewAt);
  const due = record(early, '人', 'unaided', start + day);
  assert.equal(due.人.unaidedStreak, 2);
  assert.equal(due.人.nextReviewAt, start + 4 * day);
  assert.equal(initial.人.attempts, 1);
  assert.equal(isWritingReviewDue(due.人, due.人.nextReviewAt - 1), false);
  assert.equal(isWritingReviewDue(due.人, due.人.nextReviewAt), true);
  assert.equal(isWritingReviewDue(undefined, start), false);
});

test('hints and misses reset independent recall and schedule short retries; ungraded does not score', () => {
  const first = record({}, '口', 'unaided', start);
  const hinted = record(first, '口', 'assisted', start + 1000);
  const missed = record(hinted, '口', 'missed', start + 2000);
  assert.equal(hinted.口.outcome, 'assisted');
  assert.equal(missed.口.outcome, 'missed');
  assert.equal(hinted.口.unaidedStreak, 0);
  assert.equal(missed.口.unaidedStreak, 0);
  assert.ok(missed.口.nextReviewAt < hinted.口.nextReviewAt);
  assert.ok(hinted.口.nextReviewAt < start + day);
  assert.equal(record(missed, '口', 'ungraded', start + 3000), missed);
  assert.equal(record(missed, '口', 'unaided', start + 4000).口.unaidedStreak, 1);
});

test('sessions prioritize overdue characters, reserve new practice, and stay scoped', () => {
  let progress: CharacterWritingProgress = {};
  const dueIds = ['一', '二', '三', '四', '五', '六'];
  dueIds.forEach((id, i) => { progress = record(progress, id, 'missed', start + i); });
  progress = record(progress, '七', 'unaided', start + day);
  const ids = ['六', '七', '五', '八', '四', '三', '二', '一', '一', '', '__proto__'];
  assert.deepEqual(createCharacterWritingSession(ids, progress, start + day), ['一', '二', '三', '四', '八']);
  assert.deepEqual(createCharacterWritingSession(['七', '八', '一', '九'], progress, start + day), ['一', '八', '九', '七']);
  assert.deepEqual(createCharacterWritingSession(['七', '七'], progress, start + day), ['七']);
  assert.deepEqual(createCharacterWritingSession([], progress, start), []);
  assert.deepEqual(createCharacterWritingSession(dueIds, {}, start), dueIds.slice(0, 5));
});

test('retry includes missed or hinted characters only until latest scored recall succeeds', () => {
  assert.deepEqual(getWritingRetryIds([
    { id: '人', outcome: 'assisted' }, { id: '月', outcome: 'ungraded' },
    { id: '水', outcome: 'missed' }, { id: '人', outcome: 'unaided' },
    { id: '水', outcome: 'ungraded' }, { id: '山', outcome: 'assisted' }, { id: '水', outcome: 'missed' },
  ]), ['水', '山']);
});

test('storage round-trips summary data only and recovers valid entries from malformed records', () => {
  const progress = record({}, '月', 'missed', start);
  const withStrokes = { 月: { ...progress.月, strokes: [[1, 2]], note: 'not writing progress' } };
  const raw = serializeCharacterWritingProgress(withStrokes);
  assert.doesNotMatch(raw, /strokes|note/);
  assert.deepEqual(parseCharacterWritingProgress(raw), progress);
  const envelope = JSON.parse(raw);
  Object.defineProperty(envelope.entries, '__proto__', { value: progress.月, enumerable: true });
  envelope.entries.invalid = { ...progress.月, attempts: -1 };
  envelope.entries.invalidTime = { ...progress.月, nextReviewAt: start - 1 };
  envelope.entries.invalidOutcome = { ...progress.月, outcome: 'ungraded' };
  assert.deepEqual(parseCharacterWritingProgress(JSON.stringify(envelope)), progress);
  for (const bad of [null, 'not JSON', 'null', '[]', '{}', JSON.stringify({ ...envelope, version: 999 })]) {
    assert.deepEqual(parseCharacterWritingProgress(bad), {});
  }
  assert.equal(record(progress, '__proto__', 'unaided', start), progress);
});

test('ignores stale or invalid evidence and caps long-term review intervals at a month', () => {
  let progress = record({}, '木', 'unaided', start);
  assert.equal(record(progress, '木', 'missed', start - 1), progress);
  assert.equal(record(progress, '木', 'missed', NaN), progress);
  for (const gap of [3, 7, 14, 30, 30, 30]) {
    const now = progress.木.nextReviewAt;
    progress = record(progress, '木', 'unaided', now);
    assert.equal(progress.木.nextReviewAt, now + gap * day);
  }
});
