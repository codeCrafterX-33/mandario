import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import esmock from 'esmock';

const root = process.cwd();
test('learning access keeps signed-in access free but rejects missing and deleted accounts', async () => {
  for (const [row, allowed] of [[{deletedAt: null}, true], [{deletedAt: new Date()}, false], [null, false]] as const) {
    const mod = await esmock.strict(path.join(root, 'lib/course-membership.ts'), {
      'server-only': {},
      [path.join(root, 'lib/admin-auth.ts')]: {isCurrentUserAdmin: async () => false},
      [path.join(root, 'lib/prismadb.ts')]: {prismadb: {user: {findUnique: async () => row}}},
    });
    assert.equal(await mod.canAccessLearningLibrary('learner'), allowed);
    assert.equal(await mod.canAccessLearningLibrary(''), false);
  }
});
