import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';

async function loadAction(userId: string | null, fail = false) {
  const writes: unknown[] = [];
  const invalidations: string[] = [];
  const actionModule = await esmock.strict(path.join(process.cwd(), 'app/profile/goal/actions.ts'), {
    'next/cache': { revalidatePath: (path: string) => invalidations.push(path) },
    [path.join(process.cwd(), 'lib/clerk-user-sync.ts')]: { syncCurrentClerkUser: async () => userId },
    [path.join(process.cwd(), 'lib/prismadb.ts')]: {
      prismadb: { learningGoal: { upsert: async (data: unknown) => { if (fail) throw new Error('offline'); writes.push(data); } } },
    },
  });
  return { ...actionModule, writes, invalidations };
}

test('goal saves require sign-in and validate course before writing', async () => {
  const form = new FormData();
  form.set('trackId', 'hsk-1');
  form.set('targetDate', '');
  const anonymous = await loadAction(null);
  assert.equal((await anonymous.saveLearningGoal({ message: '', ok: false }, form)).ok, false);
  assert.equal(anonymous.writes.length, 0);
  form.set('trackId', 'hsk-7');
  const signedIn = await loadAction('learner-a');
  assert.equal((await signedIn.saveLearningGoal({ message: '', ok: false }, form)).ok, false);
  assert.equal(signedIn.writes.length, 0);
});

test('goal saves use authenticated identity and refresh dashboard', async () => {
  const action = await loadAction('learner-a');
  const form = new FormData();
  form.set('trackId', 'hsk-6');
  form.set('targetDate', '2027-03-01');
  form.set('userId', 'learner-b');
  assert.equal((await action.saveLearningGoal({ message: '', ok: false }, form)).ok, true);
  const write = action.writes[0] as { where: { userId: string }; create: { userId: string; trackId: string } };
  assert.equal(write.where.userId, 'learner-a');
  assert.equal(write.create.userId, 'learner-a');
  assert.equal(write.create.trackId, 'hsk-6');
  assert.deepEqual(action.invalidations, ['/profile', '/profile/progress']);
});

test('goal save errors remain visible and do not report success', async () => {
  const action = await loadAction('learner-a', true);
  const form = new FormData();
  form.set('trackId', 'hsk-1');
  form.set('targetDate', '');
  const state = await action.saveLearningGoal({ message: '', ok: false }, form);
  assert.equal(state.ok, false);
  assert.match(state.message, /could not be saved/);
});
