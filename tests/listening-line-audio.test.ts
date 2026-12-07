import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { listeningClipFilter, listeningLineRanges } from '../scripts/split-listening-audio.mjs';
import { listeningEpisodes } from '../lib/listening-curriculum';
import hsk1 from '../content/course/hsk-1/audio-manifest.json';
import hsk2 from '../content/course/hsk-2/audio-manifest.json';
import hsk4 from '../content/course/hsk-4/audio-manifest.json';
import hsk3 from '../content/course/hsk-3/audio-manifest.json';

test('cuts later in a recording remain audible after their fades', {
  skip: spawnSync('ffmpeg', ['-version']).status !== 0,
}, () => {
  for (const start of [0, 3, 6]) {
    const pcm = execFileSync('ffmpeg', [
      '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=8',
      '-af', listeningClipFilter(start, start + 1), '-ar', '8000', '-ac', '1',
      '-f', 'f32le', 'pipe:1',
    ]);
    let energy = 0;
    for (let offset = 0; offset < pcm.length; offset += 4) energy += pcm.readFloatLE(offset) ** 2;
    assert.ok(Math.sqrt(energy / (pcm.length / 4)) > 0.05, `Silent clip starting at ${start}s`);
    assert.ok(Math.abs(pcm.length / 4 / 8000 - 1) < 0.02);
  }
});

test('line ranges cover every spoken turn without gaps or overlapping audio', () => {
  const ranges = listeningLineRanges({ lines: ['first', 'second'], starts: [0, 3] }, 8);
  assert.deepEqual(ranges, [{ start: 0, end: 3 }, { start: 3, end: 8 }]);
});

test('splitting rejects incomplete or invalid timestamps before cutting audio', () => {
  for (const starts of [[0], [0, 0], [0, -1], [0, 9], [1, 3], [0, NaN]]) {
    assert.throws(() => listeningLineRanges({ lines: ['a', 'b'], starts }, 8));
  }
  assert.throws(() => listeningLineRanges({ lines: [], starts: [] }, 8));
});

test('every listening episode maps its spoken turns to unique hosted clips and retains its full recording', () => {
  const manifests: Record<string, Record<string, string>> = { 'hsk-1': hsk1, 'hsk-2': hsk2, 'hsk-3': hsk3, 'hsk-4': hsk4 };
  const keys = new Set<string>();
  for (const episode of listeningEpisodes) {
    const urls = manifests[episode.trackId];
    assert.equal(episode.lineAudioKeys.length, episode.lines.length);
    assert.match(urls[episode.audioKey], /^https:\/\/res\.cloudinary\.com\//);
    for (const key of episode.lineAudioKeys) {
      assert.ok(!keys.has(key));
      keys.add(key);
      assert.match(urls[key], /^https:\/\/res\.cloudinary\.com\/.*-line-\d{2}-[a-f0-9]{12}\.mp3$/);
      assert.notEqual(urls[key], urls[episode.audioKey]);
    }
  }
  assert.equal(listeningEpisodes.filter(item => item.trackId === 'hsk-1').length, 13);
  assert.equal(listeningEpisodes.filter(item => item.trackId === 'hsk-1').reduce((sum, item) => sum + item.lines.length, 0), 112);
  assert.equal(keys.size, listeningEpisodes.reduce((sum, item) => sum + item.lines.length, 0));
});
