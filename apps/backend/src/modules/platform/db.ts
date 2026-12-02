import { Pool, PoolClient, QueryResultRow } from 'pg';

export const DATABASE_URL =
  process.env.DATABASE_URL || 'postgresql://localhost:5432/xyratech_core';

export const pool = new Pool({
  connectionString: DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30_000,
});

pool.on('error', (error: Error) => {
  console.error('[platform-db] idle client error', error);
});

/**
 * Owner-level connection. Used only by trusted bootstrap/auth paths that need
 * to read platform administrator and session records before a tenant context
 * exists. Never used to read school-owned records.
 */
export function ownerQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
) {
  return pool.query<T>(text, params);
}

/**
 * Runs a query inside a transaction as the restricted `xyra_app` role with an
 * explicit platform-admin identity. RLS policies reject access when the
 * setting is missing or the admin is inactive.
 */
export async function withAdminDb<T>(
  adminId: string | null,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local role xyra_app');
    await client.query("select set_config('app.admin_id', $1, true)", [adminId ?? '']);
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

/** Public paths (invitation preview/acceptance) use trusted definer functions. */
export async function withPublicDb<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query('set local role xyra_app');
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
