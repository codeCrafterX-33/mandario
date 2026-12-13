import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { listeningClipFilter, listeningLineRanges } from '../scripts/split-listening-audio.mjs';
import { listeningEpisodes } from '../lib/listening-curriculum';
import hsk1 from '../content/course/hsk-1/audio-manifest.json';
import hsk2 from '../content/course/hsk-2/audio-manifest.json';
import hsk4 from '../content/course/hsk-4/audio-manifest.json';
import hsk5 from '../content/course/hsk-5/audio-manifest.json';
import hsk6 from '../content/course/hsk-6/audio-manifest.json';
import { courseTracks } from '../lib/chinese-course';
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
  for (const episode of listeningEpisodes.filter(item => item.trackId in manifests)) {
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
  assert.equal(keys.size, listeningEpisodes.filter(item => item.trackId in manifests).reduce((sum, item) => sum + item.lines.length, 0));
});

for (const [track, manifest, count] of [['hsk-5', hsk5, 36], ['hsk-6', hsk6, 40]] as const) {
  test(`${track} has one hosted Listening Lab episode with four evidence questions per lesson`, () => {
    const lessons = courseTracks[track].lessons;
    const episodes = listeningEpisodes.filter(episode => episode.trackId === track);
    const audio: Record<string, string> = manifest;
    assert.equal(episodes.length, count);
    assert.deepEqual(episodes.map(episode => episode.prerequisite), lessons.map(lesson => lesson.slug));
    assert.equal(new Set(episodes.map(episode => audio[episode.audioKey])).size, count);
    for (const [index, episode] of episodes.entries()) {
      const lesson = lessons[index];
      assert.equal(lesson.listening?.id, episode.id);
      assert.equal(episode.questions.length, 4);
      assert.equal(new Set(episode.questions.map(question => question.prompt)).size, 4);
      assert.ok(new Set(episode.questions.map(question => question.answer)).size > 1);
      for (const question of episode.questions) {
        assert.ok(episode.lines[question.line], episode.id);
        assert.ok(question.cue);
        assert.equal(new Set(question.options).size, 3);
        assert.ok(question.options[question.answer]);
      }
      assert.equal(episode.starts.length, episode.lines.length);
      assert.equal(episode.starts[0], 0);
      assert.ok(episode.starts.every((start, i) => Number.isFinite(start) && (i === 0 || start > episode.starts[i - 1])));
      assert.ok(episode.targetSeconds! > episode.starts.at(-1)!);
      assert.match(audio[episode.audioKey], new RegExp(`^https://res\\.cloudinary\\.com/.+/mandario/listening/${track}/`));
      const dedicated = audio[episode.audioKey].includes('-lab-gem1-');
      const expectedKeys = dedicated
        ? episode.lines.map((_, i) => `dialogue:${episode.id}-line-${String(i + 1).padStart(2, '0')}`)
        : lesson.texts!.flatMap(block => block.lines.map((line, i) =>
          (i % 2 ? 'male:' : 'female:') + line.chinese.trim(),
        ));
      assert.deepEqual(episode.lineAudioKeys, expectedKeys);
      for (const key of expectedKeys) {
        const folder = dedicated ? 'listening' : 'course-audio';
        assert.match(audio[key], new RegExp(`^https://res\\.cloudinary\\.com/.+/mandario/${folder}/${track}/`));
        if (dedicated) assert.match(audio[key], /-line-\d{2}-[a-f0-9]{12}\.mp3$/);
        assert.notEqual(audio[key], audio[episode.audioKey]);
      }
    }
  });
}
