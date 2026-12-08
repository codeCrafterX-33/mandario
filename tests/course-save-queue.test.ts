import test from 'node:test';
import assert from 'node:assert/strict';
import { CourseSaveQueue } from '../lib/course-save-queue';

test('failed course writes retain their order for retry, including word removals', async () => {
  const sent: unknown[] = [], states: string[] = [];
  let fail = true;
  const queue = new CourseSaveQueue(async payload => {
    sent.push(payload);
    if (fail) throw new Error('offline');
  }, state => states.push(state));
  queue.enqueue({ action: 'save' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(states.at(-1), 'error');
  fail = false;
  queue.enqueue({ action: 'remove' });
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(sent, [{ action: 'save' }, { action: 'save' }, { action: 'remove' }]);
  assert.equal(states.at(-1), 'saved');
});

test('a queued step is not marked saved before the server acknowledges it', async () => {
  let acknowledge!: () => void;
  const states: string[] = [];
  const queue = new CourseSaveQueue(() => new Promise<void>(resolve => { acknowledge = resolve; }), state => states.push(state));
  queue.enqueue({ type: 'step' });
  assert.deepEqual(states, ['saving']);
  acknowledge();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(states, ['saving', 'saved']);
});
