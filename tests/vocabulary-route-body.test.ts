import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';

test('vocabulary bounds streamed bodies and keeps valid saves working', async () => {
  let reads = 0, writes = 0;
  const root = process.cwd();
  const route = await esmock.strict(path.join(root, 'app/api/vocabulary/progress/route.ts'), {
    [path.join(root, 'lib/clerk-user-sync.ts')]: { syncCurrentClerkUser: async () => 'learner' },
    [path.join(root, 'lib/course-membership.ts')]: { canAccessLearningLibrary: async () => true },
    [path.join(root, 'lib/env-flags.ts')]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [path.join(root, 'lib/prismadb.ts')]: { prismadb: { vocabularyItem: { findUnique: async () => { reads++; return { id: 'word' }; } } } },
    [path.join(root, 'lib/vocabulary-answer-store.ts')]: { VocabularyReceiptConflict: Error, recordVocabularyAnswer: async () => { writes++; return {}; } },
  });
  let cancelled = false;
  const body = new ReadableStream({ pull(controller) { controller.enqueue(new Uint8Array(32_769)); }, cancel() { cancelled = true; } });
  const request = (body: string | ReadableStream) => new Request('http://localhost/api/vocabulary/progress', { method: 'POST', body, duplex: 'half' } as RequestInit);
  assert.equal((await route.POST(request(body))).status, 413);
  assert.equal(cancelled, true);
  assert.equal((await route.POST(request('{'))).status, 400);
  assert.equal(reads, 0); assert.equal(writes, 0);
  const answer={operationId:crypto.randomUUID(),expectedUserId:'learner',vocabularyId:'word',correct:true};
  assert.equal((await route.POST(request(JSON.stringify({...answer,expectedUserId:'other'})))).status,409);
  assert.equal(writes,0);
  const response=await route.POST(request(JSON.stringify(answer)));
  assert.equal(response.status,200);
  assert.equal((await response.json()).operationId,answer.operationId);
  assert.equal(writes, 1);
});

test('vocabulary save recovery reads only the signed-in learner’s saved mastery and review time', async () => {
  const root = process.cwd();
  let read: unknown;
  const nextReviewAt = new Date("2026-01-03T10:00:00Z");
  let row: { masteryLevel: number; nextReviewAt: Date } | null = { masteryLevel: 3, nextReviewAt };
  const route = await esmock.strict(path.join(root, 'app/api/vocabulary/progress/route.ts'), {
    [path.join(root, 'lib/clerk-user-sync.ts')]: { syncCurrentClerkUser: async () => 'learner' },
    [path.join(root, 'lib/course-membership.ts')]: { canAccessLearningLibrary: async () => true },
    [path.join(root, 'lib/env-flags.ts')]: { isClerkConfigured: () => true, isDatabaseConfigured: () => true },
    [path.join(root, 'lib/prismadb.ts')]: { prismadb: { vocabularyProgress: { findUnique: async (query: unknown) => { read = query; return row; } } } },
    [path.join(root, 'lib/vocabulary-answer-store.ts')]: { VocabularyReceiptConflict: Error, recordVocabularyAnswer: async () => { throw new Error('Recovery must not write'); } },
  });
  const base = 'http://localhost/api/vocabulary/progress';
  assert.equal((await route.GET(new Request(base))).status, 400);
  const response = await route.GET(new Request(base + '?vocabularyId=word&userId=someone-else'));
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
  assert.deepEqual(await response.json(), { masteryLevel: 3, nextReviewAt: nextReviewAt.toISOString() });
  assert.deepEqual(read, {
    where: { userId_vocabularyId: { userId: 'learner', vocabularyId: 'word' } },
    select: { masteryLevel: true, nextReviewAt: true },
  });
  row = null;
  const missing = await route.GET(new Request(base + '?vocabularyId=new-word'));
  assert.deepEqual(await missing.json(), { masteryLevel: null, nextReviewAt: null });
});
