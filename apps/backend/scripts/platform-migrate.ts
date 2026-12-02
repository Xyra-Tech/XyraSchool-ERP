import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DATABASE_URL, pool } from '../src/modules/platform/db';

const here = path.dirname(fileURLToPath(import.meta.url));
const migrationsDir = path.join(here, '..', 'db', 'platform', 'migrations');

async function main() {
  console.log(`[platform:migrate] target ${DATABASE_URL.replace(/:\/\/[^@]*@/, '://***@')}`);

  await pool.query(`
    create table if not exists schema_migrations (
      name text primary key,
      applied_at timestamptz not null default now()
    )
  `);

  const files = (await fs.readdir(migrationsDir)).filter((file) => file.endsWith('.sql')).sort();

  for (const file of files) {
    const applied = await pool.query('select 1 from schema_migrations where name = $1', [file]);
    if (applied.rowCount) {
      console.log(`[platform:migrate] skip ${file}`);
      continue;
    }

    const sql = await fs.readFile(path.join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('insert into schema_migrations(name) values ($1)', [file]);
      await client.query('commit');
      console.log(`[platform:migrate] applied ${file}`);
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      console.error(`[platform:migrate] failed ${file}`);
      throw error;
    } finally {
      client.release();
    }
  }

  await pool.end();
  console.log('[platform:migrate] done');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
