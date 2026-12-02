# XyraTech Platform Control (Super Admin)

The platform control plane is separate from the school ERP workspace. XyraTech owns the clients;
each client school owns its academic operations.

## Levels of control

| Capability | XyraTech Super Admin | School Administrator |
| --- | --- | --- |
| Register a client school | Yes | No |
| Activate / suspend / archive a school | Yes | No |
| Subscription plan and trial | Yes | No |
| Provision the initial administrator | Yes | No |
| Create principal, teacher, student, parent accounts | No | Yes |
| Attendance, timetable, examinations, fees | No | Yes |
| Platform security, audit, support | Yes | No |

Registering a school automatically creates the tenant, default settings, a 14-day trial
subscription and exactly one School Administrator invitation. The invitation token is stored as a
SHA-256 hash, expires after 72 hours, is single-use, and the raw link is only returned once.

## Applications

| Component | Location | Port |
| --- | --- | --- |
| Super Admin portal | `apps/Xyra-tech` | 3100 |
| Platform API (mounted module) | `apps/backend/src/modules/platform` | 4200 |
| Platform schema migrations | `apps/backend/db/platform/migrations` | — |
| Platform database (local dev) | `xyratech_core` | 5432 |

The existing school staff app (`:3001`), parent/student portal (`:3002`) and in-memory ERP API
(`:4100`) are untouched.

## Database schema

| Table | Purpose |
| --- | --- |
| `platform_admins` | Trusted XyraTech operators. No public registration. |
| `platform_sessions` | Opaque, hashed session tokens with revocation and expiry. |
| `platform_roles` / `platform_permissions` / `platform_role_permissions` | Platform RBAC catalogue. |
| `platform_admin_roles` | Administrator to role assignments. |
| `subscription_plans` | Starter, Standard and Enterprise tiers with module entitlements. |
| `schools` | Client schools; `id` is the immutable tenant ID; `code` is unique. |
| `school_settings` | Inherited academic defaults and enabled modules per tenant. |
| `subscriptions` | One active/trial subscription per school. |
| `school_admin_invitations` | Expiring, single-use activation links. |
| `school_users` | Tenant-scoped accounts; the first is the School Administrator. |
| `audit_logs` | Append-only platform and tenant audit trail. |
| `schema_migrations` | Applied migration ledger. |

All tenant tables carry a tenant identifier (`school_id`, or `schools.id` itself) and have
PostgreSQL RLS enabled. The API connects as the restricted `xyra_app` role and sets
`app.admin_id` per transaction; policies require an active platform administrator. Audit rows are
insert-only for the application role. Public invitation preview and acceptance run through
`SECURITY DEFINER` functions that never expose token hashes.

## Platform permissions

```
platform.dashboard.view
platform.schools.view
platform.schools.create
platform.schools.update
platform.schools.activate
platform.schools.suspend
platform.schools.archive
platform.invitations.manage
platform.audit.view
platform.plans.view
platform.admins.manage
```

Roles: `SUPER_ADMIN` (all), `PLATFORM_SUPPORT`, `PLATFORM_FINANCE`, `PLATFORM_READ_ONLY`.
Permissions are checked on the server for every protected route; the browser never supplies a
role, tenant ID or permission.

## API

Base: `http://localhost:4200/api/v1/platform`

| Method | Path | Access |
| --- | --- | --- |
| POST | `/auth/login` | Public, rate-limited |
| GET | `/auth/me` | Session |
| POST | `/auth/logout` | Session |
| GET | `/dashboard` | `platform.dashboard.view` |
| GET | `/schools?search=&status=` | `platform.schools.view` |
| POST | `/schools` | `platform.schools.create` |
| GET | `/schools/:schoolId` | `platform.schools.view` |
| PATCH | `/schools/:schoolId` | `platform.schools.update` |
| POST | `/schools/:schoolId/activate` | `platform.schools.activate` |
| POST | `/schools/:schoolId/suspend` | `platform.schools.suspend` |
| POST | `/schools/:schoolId/archive` | `platform.schools.archive` |
| POST | `/schools/:schoolId/invitations` | `platform.invitations.manage` |
| GET | `/invitations/:token/preview` | Public |
| POST | `/invitations/:token/accept` | Public, single-use |
| GET | `/audit-logs` | `platform.audit.view` |
| GET | `/plans` | `platform.plans.view` |

Authentication uses opaque bearer tokens (12-hour lifetime), stored hashed. Five failed attempts
lock an account for 15 minutes; every attempt is audited.

## Local commands

```bash
pnpm install
pnpm db:platform:migrate     # apply platform schema to xyratech_core
pnpm db:platform:seed        # create the Super Admin (trusted bootstrap)
pnpm dev:platform            # platform API on :4200
pnpm dev:superadmin          # Super Admin portal on :3100
```

Local bootstrap credentials: `superadmin@xyratech.com` / `SuperAdmin@2026`.
Change these outside local development.

## Sample data

The school backend starts with login accounts only: students, attendance, exams, timetable,
payroll, events and other seeded records are empty. Set `SEED_DEMO_DATA=true` to load the
demo school dataset again (development only). The Super Admin database ships with role and
plan configuration but no client schools.

## Current limitations

- The newly activated School Administrator is stored in `school_users` (Argon2-equivalent scrypt
  hash), but the existing `/staff/login` flow still authenticates against the in-memory staff
  store. The school workspace sign-in must be pointed at `school_users` before that administrator
  can enter the ERP. This is the next integration step.
- School-level roles for principal, teacher, student and parent, and school-side RLS membership
  policies, are not part of this foundation yet.
- Billing is represented by plans and subscriptions only; no payment processing is implemented.
- Platform flows are verified over HTTP and by typecheck/build; there is no automated platform test
  suite yet.
