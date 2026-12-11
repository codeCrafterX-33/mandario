import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';
import { listeningEpisodes } from '../lib/listening-curriculum';
import { emptyListening } from '../lib/listening-measurement';
import { listeningContentVersion } from '../lib/listening-progress';

const root = process.cwd();
const episode = listeningEpisodes[0];
const submission = {
  attemptId: '11111111-1111-4111-8111-111111111111', episodeId: episode.id,
  contentVersion: listeningContentVersion(episode),
  firstAnswers: episode.questions.map(question => question.answer), nextQuestion: episode.questions.length,
  userId: 'another-learner', correctCount: 999,
};
const request = (body: unknown) => new Request('http://localhost/api/learn/listening', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
});

async function loadRoute(userId: string | null, configured = true, existing: unknown = null, prior = false) {
  const calls: { operation: string; data?: Record<string, unknown> }[] = [];
  const route = await esmock.strict(path.join(root, 'app/api/learn/listening/route.ts'), {
    [path.join(root, 'lib/clerk-user-sync.ts')]: { syncCurrentClerkUser: async () => userId },
    [path.join(root, 'lib/env-flags.ts')]: { isClerkConfigured: () => configured, isDatabaseConfigured: () => configured },
    [path.join(root, 'lib/prismadb.ts')]: { prismadb: {
      $transaction: async (work: (transaction: ReturnType<typeof createTransaction>) => Promise<unknown>) => {
        calls.push({ operation: 'transaction' });
        return work(createTransaction());
      },
    } },
  });
  function createTransaction() {
    return {
      $executeRaw: async () => calls.push({ operation: 'lock' }),
      listeningAttempt: {
        findUnique: async () => existing,
        findFirst: async () => prior ? {id: 'prior'} : null,
        create: async ({ data }: { data: Record<string, unknown> }) => { calls.push({ operation: 'create', data }); return data; },
        update: async ({ where, data }: { where: Record<string, unknown>; data: Record<string, unknown> }) => {
          calls.push({ operation: 'update', data: { where, ...data } }); return { ...(existing as object), ...data };
        },
      },
    };
  }
  return { route, calls };
}

test('anonymous or unconfigured listening saves do not reach attempt storage', async () => {
  const anonymous = await loadRoute(null);
  assert.equal((await anonymous.route.POST(request(submission))).status, 401);
  assert.deepEqual(anonymous.calls, []);
  const unavailable = await loadRoute('learner-a', false);
  assert.equal((await unavailable.route.POST(request(submission))).status, 503);
  assert.deepEqual(unavailable.calls, []);
});

test('listening saves use the signed-in account and calculate the score server-side', async () => {
  const { route, calls } = await loadRoute('learner-a');
  const response = await route.POST(request(submission));
  assert.equal(response.status, 200);
  const saved = calls.find(call => call.operation === 'create')!.data!;
  assert.equal(saved.userId, 'learner-a');
  assert.equal(saved.correctCount, episode.questions.length);
  assert.ok(saved.completedAt instanceof Date);
  assert.equal(calls[1].operation, 'lock');
});

test('one learner cannot reuse another learner’s attempt identifier', async () => {
  const { route, calls } = await loadRoute('learner-b', true, { id: submission.attemptId, userId: 'learner-a' });
  assert.equal((await route.POST(request(submission))).status, 409);
  assert.ok(!calls.some(call => call.operation === 'create' || call.operation === 'update'));
});

test('repeated listening saves update the same owned attempt without replacing first answers', async () => {
  const existing = {
    id: submission.attemptId, userId: 'learner-a', episodeId: episode.id, contentVersion: submission.contentVersion,
    firstAnswers: submission.firstAnswers, nextQuestion: submission.nextQuestion,
    completedAt: new Date('2026-12-06T00:00:00Z'),
  };
  const { route, calls } = await loadRoute('learner-a', true, existing);
  const response = await route.POST(request({ ...submission, firstAnswers: [], nextQuestion: 0 }));
  assert.equal(response.status, 200);
  const update = calls.find(call => call.operation === 'update')!.data!;
  assert.deepEqual(update.where, { id: existing.id, userId: 'learner-a' });
  assert.deepEqual(update.firstAnswers, existing.firstAnswers);
  assert.equal(update.nextQuestion, existing.nextQuestion);
  assert.equal(update.completedAt, existing.completedAt);
});


test('measured API attempts derive independence and mark prior practice server-side', async () => {
  const measured = { ...submission, measurementVersion: 1, listeningMeta: { ...emptyListening(), playedRatio: 1, normalRatio: 1, checkStarted: true } };
  const fresh = await loadRoute('learner-a');
  assert.equal((await fresh.route.POST(request(measured))).status, 200);
  assert.equal(fresh.calls.find(c => c.operation === 'create')!.data!.independentScore, episode.questions.length);
  const repeat = await loadRoute('learner-a', true, null, true);
  assert.equal((await repeat.route.POST(request(measured))).status, 200);
  const saved = repeat.calls.find(c => c.operation === 'create')!.data!;
  assert.equal(saved.independentScore, null);
  assert.equal((saved.listeningMeta as {repeated: boolean}).repeated, true);
});

test('listening rejects oversized streamed bodies before opening a transaction', async () => {
  const { route, calls } = await loadRoute('learner-a');
  let cancelled = false;
  const body = new ReadableStream({
    pull(controller) { controller.enqueue(new Uint8Array(32_001)); },
    cancel() { cancelled = true; },
  });
  const response = await route.POST(new Request('http://localhost/api/learn/listening', { method: 'POST', body, duplex: 'half' } as RequestInit));
  assert.equal(response.status, 413);
  assert.equal(cancelled, true);
  assert.deepEqual(calls, []);
  assert.equal((await route.POST(new Request('http://localhost/api/learn/listening', { method: 'POST', body: '{' }))).status, 400);
});
