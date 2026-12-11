import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import esmock from 'esmock';

async function viewer({ clerk, database, deleted = false }: {
  clerk: boolean; database: boolean; deleted?: boolean;
}) {
  let authReads = 0;
  let databaseReads = 0;
  const mod = await esmock.strict(path.resolve('lib/clerk-user-sync.ts'), {
    'server-only': {},
    '@clerk/nextjs/server': {
      auth: async () => { authReads++; return { userId: 'learner-a' }; },
      currentUser: async () => assert.fail('existing accounts should not fetch a Clerk profile'),
    },
    [path.resolve('lib/env-flags.ts')]: {
      isClerkConfigured: () => clerk,
      isDatabaseConfigured: () => database,
    },
    [path.resolve('lib/user-sync.ts')]: { upsertClerkUserProfile: () => assert.fail('existing accounts should not be synced again') },
    [path.resolve('lib/prismadb.ts')]: { prismadb: { user: {
      findUnique: async () => {
        databaseReads++;
        return { id: 'learner-a', deletedAt: deleted ? new Date() : null };
      },
    } } },
  });
  const result = await mod.getLearningProgressUserId();
  return { result, authReads, databaseReads };
}

test('optional learning pages do not touch account services unless both are configured', async () => {
  const unavailable = { result: null, authReads: 0, databaseReads: 0 };
  assert.deepEqual(await viewer({ clerk: false, database: true }), unavailable);
  assert.deepEqual(await viewer({ clerk: true, database: false }), unavailable);
});

test('personalized learning reads accept an active account but not its deletion tombstone', async () => {
  assert.deepEqual(await viewer({ clerk: true, database: true }), {
    result: 'learner-a', authReads: 1, databaseReads: 1,
  });
  assert.deepEqual(await viewer({ clerk: true, database: true, deleted: true }), {
    result: null, authReads: 1, databaseReads: 1,
  });
});

test('both personalized learning pages use the shared active-account guard rather than raw Clerk identity', async () => {
  for (const file of ['app/learn/page.tsx', 'app/learn/hsk/listening/page.tsx']) {
    const source = await readFile(file, 'utf8');
    assert.match(source, /import \{ getLearningProgressUserId \} from ['"]@\/lib\/clerk-user-sync['"]/);
    assert.match(source, /const userId\s*=\s*await getLearningProgressUserId\(\)/);
    assert.doesNotMatch(source, /\bauth\(\)/, file);
  }
});
