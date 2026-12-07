import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import esmock from 'esmock';

const root = process.cwd();
async function load(userId: string | null, existing: {id: string; deletedAt: Date | null} | null, active = true) {
  let fetched = 0;
  let written = 0;
  let read = 0;
  const mod = await esmock.strict(path.join(root, 'lib/clerk-user-sync.ts'), {
    'server-only': {},
    '@clerk/nextjs/server': {
      auth: async () => ({userId}),
      currentUser: async () => { fetched++; return {id: userId, emailAddresses: [], firstName: null, lastName: null, imageUrl: null}; },
    },
    [path.join(root, 'lib/prismadb.ts')]: {prismadb: {user: {findUnique: async () => { read++; return existing; }}}},
    [path.join(root, 'lib/user-sync.ts')]: {upsertClerkUserProfile: async () => {written++; return active;}},
  });
  const result = await mod.syncCurrentClerkUser();
  return {result, fetched, written, read};
}

test('existing and deleted learners do not fetch Clerk profiles or rewrite rows', async () => {
  assert.deepEqual(await load('a', {id: 'a', deletedAt: null}), {result: 'a', fetched: 0, written: 0, read: 1});
  assert.deepEqual(await load('a', {id: 'a', deletedAt: new Date()}), {result: null, fetched: 0, written: 0, read: 1});
  assert.deepEqual(await load(null, null), {result: null, fetched: 0, written: 0, read: 0});
});

test('missing learners bootstrap once and concurrent deletion rejects the session', async () => {
  assert.deepEqual(await load('a', null), {result: 'a', fetched: 1, written: 1, read: 1});
  assert.deepEqual(await load('a', null, false), {result: null, fetched: 1, written: 1, read: 1});
});

test('profile sync never clears a deletion tombstone', async () => {
  const profile = {id: 'a', email: 'a@example.com', firstName: null, lastName: null, imageUrl: null};
  for (const deletedAt of [null, new Date()]) {
    let row = {...profile, email: null as string | null, deletedAt};
    const mod = await esmock.strict(path.join(root, 'lib/user-sync.ts'), {
      'server-only': {},
      [path.join(root, 'lib/prismadb.ts')]: {prismadb: {
        $transaction: async (ops: unknown[]) => Promise.all(ops),
        user: {
          createMany: async (args: {skipDuplicates: boolean}) => {assert.equal(args.skipDuplicates, true); return {count: 0};},
          updateMany: async (args: {where: {id: string; deletedAt: null}; data: typeof profile}) => {
            assert.deepEqual(args.where, {id: 'a', deletedAt: null});
            assert.ok(!('deletedAt' in args.data));
            if (row.deletedAt) return {count: 0};
            row = {...row, ...args.data}; return {count: 1};
          },
        },
      }},
    });
    assert.equal(await mod.upsertClerkUserProfile(profile), deletedAt === null);
    assert.equal(row.deletedAt, deletedAt);
    assert.equal(row.email, deletedAt ? null : profile.email);
  }
});
