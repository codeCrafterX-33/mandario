// Applies one checked-in migration transactionally when Prisma's schema engine cannot connect.
// Additive table migrations can be rolled back at the application layer while preserving learner data.
import { config } from 'dotenv';
import { readFileSync, readdirSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });
const name = process.argv[2] ?? '202612060001_learning_goal';
const migrationRoot = new URL('../prisma/migrations/', import.meta.url);
const migrations = readdirSync(migrationRoot, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
if (!migrations.includes(name)) throw new Error('Unknown tracked migration.');
const sql = readFileSync(new URL('../prisma/migrations/' + name + '/migration.sql', import.meta.url), 'utf8');
const checksum = createHash('sha256').update(sql).digest('hex');
const url = new URL(process.env.DATABASE_URL);
if (['prefer', 'require', 'verify-ca'].includes(url.searchParams.get('sslmode'))) url.searchParams.set('sslmode', 'verify-full');
const client = new pg.Client({ connectionString: url.toString(), connectionTimeoutMillis: 15000 });
try {
  await client.connect();
  await client.query('BEGIN');
  await client.query("SELECT pg_advisory_xact_lock(hashtext('mandario-schema-migration'))");
  const existing = await client.query('SELECT checksum, finished_at, rolled_back_at FROM "_prisma_migrations" WHERE migration_name = $1', [name]);
  if (existing.rowCount) {
    if (existing.rowCount !== 1 || existing.rows[0].checksum !== checksum || !existing.rows[0].finished_at || existing.rows[0].rolled_back_at) {
      throw new Error('Migration history needs review.');
    }
  } else {
    for (const priorName of migrations.slice(0, migrations.indexOf(name))) {
      const prior = await client.query('SELECT checksum, finished_at FROM "_prisma_migrations" WHERE migration_name = $1 AND rolled_back_at IS NULL', [priorName]);
      const priorSql = readFileSync(new URL(priorName + '/migration.sql', migrationRoot), 'utf8');
      const priorChecksum = createHash('sha256').update(priorSql).digest('hex');
      if (prior.rowCount !== 1 || !prior.rows[0]?.finished_at || prior.rows[0].checksum !== priorChecksum) {
        throw new Error('Prior migration history needs review.');
      }
    }
    await client.query(sql);
    await client.query('INSERT INTO "_prisma_migrations" (id, checksum, finished_at, migration_name, started_at, applied_steps_count) VALUES ($1, $2, NOW(), $3, NOW(), 1)', [randomUUID(), checksum, name]);
  }
  await client.query('COMMIT');
  console.log(name + ' applied and verified.');
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  throw error;
} finally {
  await client.end();
}
