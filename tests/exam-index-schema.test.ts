import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

test('Prisma models the existing partial uniqueness constraint for active attempts', () => {
  const schema = fs.readFileSync('prisma/schema.prisma', 'utf8');
  const migration = fs.readFileSync('prisma/migrations/202611300003_exam_retakes/migration.sql', 'utf8');
  assert.match(schema, /previewFeatures\s*=\s*\["partialIndexes"\]/);
  assert.ok(schema.includes('@@unique([userId, examId], map: "exam_attempts_one_active_per_exam", where: raw("\\"status\\" = \'IN_PROGRESS\'"))'));
  assert.match(migration, /CREATE UNIQUE INDEX "exam_attempts_one_active_per_exam".*WHERE "status" = 'IN_PROGRESS'/);
});
