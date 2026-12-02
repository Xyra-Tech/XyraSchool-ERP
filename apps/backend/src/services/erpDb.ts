import { PoolClient, QueryResultRow } from 'pg';
import { pool } from '../modules/platform/db';

/**
 * Executes a tenant-scoped database operation as the restricted `xyra_app` role
 * with `app.school_id` set in the transaction so PostgreSQL RLS policies enforce
 * strict school-level isolation.
 */
export async function withSchoolDb<T>(
  schoolId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  if (!schoolId || !schoolId.trim()) {
    throw new Error('Tenant schoolId is required for school-scoped database access');
  }
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local role xyra_app');
    await client.query("select set_config('app.school_id', $1, true)", [schoolId.trim()]);
    const result = await fn(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
) {
  return pool.query<T>(text, params);
}
