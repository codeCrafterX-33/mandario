import assert from 'node:assert/strict';
import { test } from 'node:test';
import { listeningEpisodes } from '../lib/listening-curriculum';
import { listeningContentVersion } from '../lib/listening-progress';
import { emptyListening, emptyAssistance, emptySpeaking, mergePlayedRanges, playedRatio } from '../lib/listening-measurement';
import { readListeningRecovery, restoredCorrections, type ListeningRecovery } from '../lib/listening-recovery';

const episode = listeningEpisodes[0], contentVersion = listeningContentVersion(episode);
function recovery(): ListeningRecovery {
  return { baselineId: null, pending: true, ranges: [[0, 4]], normalRanges: [[0, 4]], submission: {
    attemptId: '11111111-1111-4111-8111-111111111111', episodeId: episode.id, contentVersion,
    firstAnswers: [0], nextQuestion: 1, measurementVersion: 1,
    listeningMeta: { ...emptyListening(), checkStarted: true, playedRatio: .4, normalRatio: .4 },
    assistanceMeta: emptyAssistance(), speakingMeta: emptySpeaking(),
  } };
}
const read = (r: ListeningRecovery, initial: { id: string; firstAnswers: number[] } | null = null) =>
  readListeningRecovery(JSON.stringify(r), episode, contentVersion, initial);

test('pending first answers and exact heard ranges survive reload without filling seek gaps', () => {
  const r = read(recovery())!;
  assert.deepEqual(r.submission.firstAnswers, [0]);
  assert.equal(r.pending, true);
  assert.equal(playedRatio(mergePlayedRanges(r.ranges, [8, 10], 10), 10), .6);
});

test('recovery rejects corrupt, stale, conflicting and superseded attempts', () => {
  assert.equal(readListeningRecovery('{', episode, contentVersion, null), null);
  const stale = recovery(); stale.submission.contentVersion = 'old'; assert.equal(read(stale), null);
  const invalid = recovery(); invalid.submission.firstAnswers = [999]; assert.equal(read(invalid), null);
  const badRanges = recovery(); badRanges.ranges = [[5, 2]]; assert.equal(read(badRanges), null);
  const r = recovery();
  assert.equal(read(r, { id: r.submission.attemptId, firstAnswers: [1] }), null);
  assert.equal(read(r, { id: r.submission.attemptId, firstAnswers: [0, 1] }), null);
  assert.equal(read(r, { id: 'another', firstAnswers: [] }), null);
  r.baselineId = 'previous';
  assert.ok(read(r, { id: 'previous', firstAnswers: [0, 1] }));
  assert.ok(read(r, { id: r.submission.attemptId, firstAnswers: [0] }));
});

test('saved review repairs restore the canonical correct choices', () => {
  assert.deepEqual(restoredCorrections([0, 1], episode), { 0: episode.questions[0].answer, 1: episode.questions[1].answer });
});

test('completion badges query only the current version of each episode', async () => {
  const { default: esmock } = await import('esmock');
  const path = await import('node:path');
  const root = process.cwd();
  let completionWhere: { OR: { episodeId: string; contentVersion: string }[] } | undefined;
  const { default: Page } = await esmock.strict(path.join(root, 'app/learn/hsk/listening/page.tsx'), {
    'next/link': { default: () => null },
    '@clerk/nextjs/server': { auth: async () => ({ userId: 'learner-a' }) },
    [path.join(root, 'lib/env-flags.ts')]: { isDatabaseConfigured: () => true, isClerkConfigured: () => true },
    [path.join(root, 'lib/prismadb.ts')]: { prismadb: { listeningAttempt: {
      findFirst: async () => null,
      findMany: async ({ where }: { where: typeof completionWhere }) => { completionWhere = where; return []; },
    } } },
    [path.join(root, 'app/learn/hsk/listening/practice.tsx')]: { ListeningPractice: () => null },
    [path.join(root, 'app/learn/hsk/listening/episode-nav.tsx')]: { EpisodeNav: () => null },
    [path.join(root, 'components/mascot/LaoshiToast.tsx')]: { LaoshiToastViewport: () => null },
    [path.join(root, 'app/learn/hsk/listening/listening.css')]: {},
  });
  const React = await import('react');
  Object.assign(globalThis, { React });
  await Page({ searchParams: Promise.resolve({ track: 'hsk-1' }) });
  assert.deepEqual(completionWhere?.OR, listeningEpisodes.filter(e => e.trackId === 'hsk-1').map(e => ({
    episodeId: e.id, contentVersion: listeningContentVersion(e),
  })));
});

test('comparison playback provides visible native model controls for manual retry', async () => {
  const React = await import('react');
  Object.assign(globalThis, { React });
  const { renderToStaticMarkup } = await import('react-dom/server');
  const { LocalRecorder } = await import('../app/learn/hsk/listening/local-recorder');
  const html = renderToStaticMarkup(React.createElement(LocalRecorder, {
    modelUrl: 'https://example.com/model.mp3', speed: 1, claimAudio: () => {}, onRecorded: () => {},
  }));
  assert.match(html, /<audio[^>]*controls=""[^>]*aria-label="Model for comparison"/);
});
