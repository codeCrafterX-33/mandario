import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildListeningRequest, pacificQuotaDay, LISTENING_TTS_MODELS } from '../scripts/generate-listening-pilot.mjs';

test('listening generation keeps multi-speaker turns together and rejects unapproved models', () => {
  const episode = { lines: [['Lin', '你好！'], ['Chen', '你好。']] };
  for (const model of LISTENING_TTS_MODELS) {
    const request = buildListeningRequest(episode, model);
    assert.equal(request.model, model);
    assert.equal(request.store, false);
    assert.equal(request.input[0].content.length, 2);
    assert.deepEqual(request.generation_config.speech_config, [
      { speaker: 'Lin', voice: 'Fola' }, { speaker: 'Chen', voice: 'Puck' },
    ]);
  }
  assert.throws(() => buildListeningRequest(episode, 'paid-fallback'));
});

test('daily quota uses the Pacific calendar rather than the machine timezone', () => {
  assert.equal(pacificQuotaDay(new Date('2026-12-06T07:59:00Z')), '2026-12-05');
  assert.equal(pacificQuotaDay(new Date('2026-12-06T08:00:00Z')), '2026-12-06');
});
