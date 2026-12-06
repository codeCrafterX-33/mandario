import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';

async function loadSubmit(saveLearningGoal: (previous: unknown, form: FormData) => Promise<unknown>) {
  return esmock.strict(path.join(process.cwd(), 'components/profile/LearningGoalForm.tsx'), {
    [path.join(process.cwd(), 'app/profile/goal/actions.ts')]: { saveLearningGoal },
    [path.join(process.cwd(), 'components/mascot/LaoshiMessage.tsx')]: { LaoshiMessage: () => null },
  });
}

test('a goal-save transport failure returns a retry message and a later retry can succeed', async () => {
  let calls = 0;
  const form = new FormData();
  form.set('trackId', 'hsk-2');
  form.set('targetDate', '2027-03-01');
  const { submitLearningGoal } = await loadSubmit(async (_previous, submitted) => {
    assert.equal(submitted, form);
    calls++;
    if (calls === 1) throw new TypeError('network error');
    return { ok: true, message: 'Your learning goal is saved.' };
  });
  const failed = await submitLearningGoal({ ok: false, message: '' }, form);
  assert.equal(failed.ok, false);
  assert.match(failed.message, /couldn’t confirm/);
  assert.equal(form.get('trackId'), 'hsk-2');
  assert.equal(form.get('targetDate'), '2027-03-01');
  const retried = await submitLearningGoal(failed, form);
  assert.equal(retried.ok, true);
  assert.equal(calls, 2);
});

test('goal validation failures remain actionable without reporting a successful save', async () => {
  const validation = { ok: false, message: 'Choose a valid target date.' };
  const { submitLearningGoal } = await loadSubmit(async () => validation);
  assert.deepEqual(await submitLearningGoal({ ok: false, message: '' }, new FormData()), validation);
});
