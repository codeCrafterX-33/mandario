import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advancedTake, buildListeningRequest, buildWordRequest, pacificQuotaDay, LISTENING_TTS_MODELS } from '../scripts/generate-listening-pilot.mjs';
import { advancedListeningEpisodes } from '../lib/advanced-listening-curriculum';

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

test('advanced takes retain every spoken line and pause only at scene boundaries', () => {
  for (const level of [5, 6]) {
    const episodes = advancedListeningEpisodes.filter(e => e.trackId === 'hsk-' + level);
    for (let offset = 0; offset < episodes.length; offset += 4) {
      const group = episodes.slice(offset, offset + 4);
      const first = String(offset + 1).padStart(2, '0');
      const last = String(offset + group.length).padStart(2, '0');
      const take = advancedTake(`hsk${level}-${first}-${last}`);
      assert.deepEqual(take.episodes, group.map(e => ({ id: e.id, turns: e.lines.length })));
      const parts = buildListeningRequest(take, LISTENING_TTS_MODELS[0]).input[0].content;
      let index = 0;
      for (const episode of group) {
        for (const [line, transcript] of episode.lines.entries()) {
          assert.equal(parts[index].text, transcript[1].trim());
          assert.equal(parts[index].annotations[0].style.includes('new scene'), line === 0 && index > 0);
          index++;
        }
      }
      assert.equal(parts.length, index);
    }
  }
  assert.throws(() => advancedTake('hsk5-01-05'));
});

test('isolated words supply pinyin as pronunciation guidance and keep only hanzi in the spoken text', () => {
  const words = [{ hanzi: '还', pinyin: 'hái' }, { hanzi: '还', pinyin: 'huán' }];
  const request = buildWordRequest(words, LISTENING_TTS_MODELS[0]);
  assert.deepEqual(request.generation_config.speech_config, [{ voice: 'Fola' }]);
  for (const [index, word] of words.entries()) {
    const part = request.input[0].content[index];
    assert.equal(part.text, word.hanzi);
    assert.ok(part.annotations[0].style.includes(word.pinyin));
  }
  assert.throws(() => buildWordRequest(words, 'paid-fallback'));
  assert.throws(() => buildWordRequest([], LISTENING_TTS_MODELS[0]));
});
