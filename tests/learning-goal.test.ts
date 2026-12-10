import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseLearningGoal } from '../lib/learning-goal';

test('learning goals accept available courses with optional dates', () => {
  assert.deepEqual(parseLearningGoal('hsk-1', ''), { trackId: 'hsk-1', targetDate: null });
  assert.deepEqual(parseLearningGoal('hsk-6', ''), { trackId: 'hsk-6', targetDate: null });
  assert.equal(parseLearningGoal('hsk-2', '2027-02-28').targetDate?.toISOString(), '2027-02-28T00:00:00.000Z');
});

test('learning goals reject unavailable courses and invalid calendar dates', () => {
  for (const [track, date] of [['hsk-7', ''], ['__proto__', ''], ['hsk-1', '2027-02-30'], ['hsk-1', 'tomorrow']]) {
    assert.throws(() => parseLearningGoal(track, date));
  }
  assert.throws(() => parseLearningGoal(null, ''));
});
