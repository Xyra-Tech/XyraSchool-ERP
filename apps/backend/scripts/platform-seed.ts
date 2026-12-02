import { pool } from '../src/modules/platform/db';
import { hashPassword } from '../src/modules/platform/security';

const email = (process.env.SUPER_ADMIN_EMAIL || 'superadmin@xyratech.com').toLowerCase();
const password = process.env.SUPER_ADMIN_PASSWORD || 'SuperAdmin@2026';
const fullName = process.env.SUPER_ADMIN_NAME || 'XyraTech Super Admin';

async function main() {
  if (password.length < 10) {
    throw new Error('SUPER_ADMIN_PASSWORD must be at least 10 characters');
  }

  const existing = await pool.query('select id from platform_admins where email = $1', [email]);
  if (existing.rowCount) {
    console.log(`[platform:seed] platform admin already exists: ${email}`);
    await pool.end();
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('begin');
    const inserted = await client.query<{ id: string }>(
      `insert into platform_admins (email, full_name, password_hash)
       values ($1, $2, $3) returning id`,
      [email, fullName, hashPassword(password)]
    );
    const adminId = inserted.rows[0].id;
    await client.query(
      `insert into platform_admin_roles (admin_id, role_code) values ($1, 'SUPER_ADMIN')`,
      [adminId]
    );
    await client.query(
      `insert into audit_logs (actor_id, actor_email, actor_role, action, target_type, target_id, result, metadata)
       values ($1, $2, 'SUPER_ADMIN', 'PLATFORM_ADMIN_BOOTSTRAPPED', 'platform_admin', $3, 'SUCCESS',
               jsonb_build_object('source', 'bootstrap-script'))`,
      [adminId, email, adminId]
    );
    await client.query('commit');
    console.log(`[platform:seed] created platform admin ${email}`);
    console.log(`[platform:seed] password: ${password} (change immediately outside local development)`);
  } catch (error) {
    await client.query('rollback').catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
