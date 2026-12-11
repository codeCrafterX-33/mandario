import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

test('admin grant records are not presented as active learning access controls', async () => {
  const overview = await readFile('app/admin/page.tsx', 'utf8');
  const list = await readFile('app/admin/users/page.tsx', 'utf8');
  const detail = await readFile('app/admin/users/[userId]/page.tsx', 'utf8');

  assert.match(overview, /Learners with Manual Library Grants/);
  assert.match(list, /do not change current learner access/);
  assert.match(detail, /do not change what this learner can open/);
  assert.match(detail, /Manual library grant removed\. The learner still has access/);
  assert.match(detail, /Exam grant removed\. The learner can still open this exam/);
  assert.doesNotMatch(detail, /Restricted exam|Revoke Full Access|Full learning access revoked/);
});
