-- =============================================================================
-- XyraTech Platform Core — Phase 1 Foundation
-- Shared PostgreSQL database with logical tenant isolation and RLS.
-- =============================================================================

create extension if not exists pgcrypto;
create extension if not exists citext;

-- -----------------------------------------------------------------------------
-- Platform RBAC catalogue
-- -----------------------------------------------------------------------------
create table if not exists platform_roles (
  code        text primary key,
  name        text not null,
  description text not null default '',
  is_system   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists platform_permissions (
  code        text primary key,
  description text not null default '',
  created_at  timestamptz not null default now()
);

create table if not exists platform_role_permissions (
  role_code       text not null references platform_roles(code) on delete cascade,
  permission_code text not null references platform_permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);

-- -----------------------------------------------------------------------------
-- Trusted platform administrators (never created through public registration)
-- -----------------------------------------------------------------------------
create table if not exists platform_admins (
  id                    uuid primary key default gen_random_uuid(),
  email                 citext not null unique,
  full_name             text not null,
  password_hash         text not null,
  is_active             boolean not null default true,
  failed_login_attempts integer not null default 0,
  locked_until          timestamptz,
  last_login_at         timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

create table if not exists platform_admin_roles (
  admin_id  uuid not null references platform_admins(id) on delete cascade,
  role_code text not null references platform_roles(code) on delete restrict,
  primary key (admin_id, role_code)
);

create table if not exists platform_sessions (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid not null references platform_admins(id) on delete cascade,
  token_hash  text not null unique,
  ip_address  text,
  user_agent  text,
  expires_at  timestamptz not null,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists platform_sessions_admin_idx on platform_sessions(admin_id);

-- -----------------------------------------------------------------------------
-- Subscription plans
-- -----------------------------------------------------------------------------
create table if not exists subscription_plans (
  code          text primary key,
  name          text not null,
  description   text not null default '',
  price_monthly numeric(12, 2) not null default 0,
  currency      text not null default 'INR',
  max_users     integer,
  max_students  integer,
  modules       text[] not null default '{}',
  is_active     boolean not null default true,
  created_at    timestamptz not null default now()
);

-- -----------------------------------------------------------------------------
-- Schools (each row is an immutable tenant)
-- -----------------------------------------------------------------------------
create table if not exists schools (
  id                    uuid primary key default gen_random_uuid(),
  code                  text not null unique,
  name                  text not null,
  registration_number   text,
  school_type           text not null default 'K12',
  board_affiliation     text not null default 'CBSE',
  email                 citext not null,
  phone                 text not null,
  address_line          text not null,
  city                  text not null,
  state                 text not null,
  country               text not null default 'India',
  postal_code           text not null,
  website               text,
  principal_name        text not null,
  principal_email       citext not null,
  principal_phone       text,
  contact_person_name   text not null,
  contact_person_email  citext not null,
  contact_person_phone  text,
  logo_url              text,
  academic_year_label   text not null,
  status                text not null default 'PROVISIONING'
                        check (status in ('PROVISIONING', 'PENDING_ACTIVATION', 'ACTIVE', 'SUSPENDED', 'ARCHIVED')),
  plan_code             text not null references subscription_plans(code) on delete restrict,
  created_by            uuid references platform_admins(id) on delete set null,
  activated_at          timestamptz,
  suspended_at          timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);
create index if not exists schools_status_idx on schools(status);
create index if not exists schools_created_at_idx on schools(created_at desc);

create table if not exists school_settings (
  school_id            uuid primary key references schools(id) on delete cascade,
  timezone             text not null default 'Asia/Kolkata',
  default_language     text not null default 'en',
  working_days         integer[] not null default '{1,2,3,4,5,6}',
  periods_per_day      integer not null default 8,
  period_minutes       integer not null default 45,
  attendance_mode      text not null default 'DAILY',
  examination_mode     text not null default 'TERM',
  fee_cycle            text not null default 'TERM',
  notification_prefs   jsonb not null default '{"email": true, "sms": false, "inApp": true}'::jsonb,
  module_access        text[] not null default '{}',
  updated_at           timestamptz not null default now()
);

create table if not exists subscriptions (
  id             uuid primary key default gen_random_uuid(),
  school_id      uuid not null references schools(id) on delete cascade,
  plan_code      text not null references subscription_plans(code) on delete restrict,
  status         text not null default 'TRIAL'
                 check (status in ('TRIAL', 'ACTIVE', 'EXPIRED', 'SUSPENDED', 'CANCELLED')),
  starts_at      timestamptz not null default now(),
  trial_ends_at  timestamptz,
  ends_at        timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
create unique index if not exists subscriptions_school_active_idx
  on subscriptions(school_id) where status in ('TRIAL', 'ACTIVE');
create index if not exists subscriptions_status_idx on subscriptions(status);

-- -----------------------------------------------------------------------------
-- Initial School Administrator invitation (one per school, expiring token)
-- -----------------------------------------------------------------------------
create table if not exists school_admin_invitations (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references schools(id) on delete cascade,
  email        citext not null,
  full_name    text not null,
  token_hash   text not null unique,
  status       text not null default 'PENDING'
               check (status in ('PENDING', 'ACCEPTED', 'REVOKED', 'EXPIRED')),
  expires_at   timestamptz not null,
  invited_by   uuid references platform_admins(id) on delete set null,
  accepted_at  timestamptz,
  created_at   timestamptz not null default now()
);
create unique index if not exists school_admin_invitations_one_pending_idx
  on school_admin_invitations(school_id) where status = 'PENDING';

-- -----------------------------------------------------------------------------
-- School-level users (tenant-scoped). The first row is the School Administrator.
-- Teachers, students and parents are created by the School Administrator later.
-- -----------------------------------------------------------------------------
create table if not exists school_users (
  id                    uuid primary key default gen_random_uuid(),
  school_id             uuid not null references schools(id) on delete cascade,
  email                 citext not null,
  full_name             text not null,
  password_hash         text not null,
  status                text not null default 'ACTIVE'
                        check (status in ('INVITED', 'ACTIVE', 'SUSPENDED')),
  is_school_admin       boolean not null default false,
  failed_login_attempts integer not null default 0,
  locked_until          timestamptz,
  last_login_at         timestamptz,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  unique (school_id, email)
);
create index if not exists school_users_school_idx on school_users(school_id);

-- -----------------------------------------------------------------------------
-- Append-only audit trail
-- -----------------------------------------------------------------------------
create table if not exists audit_logs (
  id           bigserial primary key,
  actor_id     uuid,
  actor_email  text,
  actor_role   text,
  school_id    uuid,
  action       text not null,
  target_type  text not null,
  target_id    text,
  result       text not null default 'SUCCESS' check (result in ('SUCCESS', 'FAILURE')),
  ip_address   text,
  user_agent   text,
  metadata     jsonb not null default '{}'::jsonb,
  created_at   timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on audit_logs(created_at desc);
create index if not exists audit_logs_school_idx on audit_logs(school_id);
create index if not exists audit_logs_actor_idx on audit_logs(actor_id);

-- =============================================================================
-- RLS: tenant data is only readable/writable with a verified platform admin
-- context. The API connects as a restricted role and sets app.admin_id per
-- transaction; school IDs are never taken from browser input.
-- =============================================================================
create or replace function platform_current_admin_id() returns uuid
language sql stable
as $$ select nullif(current_setting('app.admin_id', true), '')::uuid $$;

create or replace function platform_is_admin() returns boolean
language sql stable security definer set search_path = public, pg_temp
as $$
  select exists (
    select 1 from platform_admins a
    where a.id = platform_current_admin_id() and a.is_active
  )
$$;

revoke all on function platform_is_admin() from public;
grant execute on function platform_is_admin() to public;

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'xyra_app') then
    create role xyra_app nologin;
  end if;
end $$;

grant usage on schema public to xyra_app;
grant select, insert, update, delete on all tables in schema public to xyra_app;
grant usage, select on all sequences in schema public to xyra_app;

alter table schools enable row level security;
alter table school_settings enable row level security;
alter table subscriptions enable row level security;
alter table school_admin_invitations enable row level security;
alter table school_users enable row level security;
alter table audit_logs enable row level security;

drop policy if exists schools_admin_all on schools;
create policy schools_admin_all on schools for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists school_settings_admin_all on school_settings;
create policy school_settings_admin_all on school_settings for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists subscriptions_admin_all on subscriptions;
create policy subscriptions_admin_all on subscriptions for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists school_admin_invitations_admin_all on school_admin_invitations;
create policy school_admin_invitations_admin_all on school_admin_invitations for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists school_users_admin_all on school_users;
create policy school_users_admin_all on school_users for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists audit_logs_admin_read on audit_logs;
create policy audit_logs_admin_read on audit_logs for select to xyra_app
  using (platform_is_admin());

drop policy if exists audit_logs_admin_insert on audit_logs;
create policy audit_logs_admin_insert on audit_logs for insert to xyra_app
  with check (platform_is_admin());

-- Audit history is append-only for the application role.
revoke update, delete on audit_logs from xyra_app;

-- Public invitation functions run as the trusted owner and never expose hashes.
create or replace function platform_invitation_preview(p_token_hash text)
returns table (
  school_id uuid,
  school_name text,
  school_code text,
  email citext,
  full_name text,
  expires_at timestamptz,
  status text
)
language sql stable security definer set search_path = public, pg_temp
as $$
  select i.school_id, s.name, s.code, i.email, i.full_name, i.expires_at, i.status
  from school_admin_invitations i
  join schools s on s.id = i.school_id
  where i.token_hash = p_token_hash
    and i.status = 'PENDING'
    and i.expires_at > now()
    and s.status not in ('ARCHIVED', 'SUSPENDED')
$$;

create or replace function platform_accept_invitation(
  p_token_hash text,
  p_full_name text,
  p_password_hash text
) returns uuid
language plpgsql security definer set search_path = public, pg_temp
as $$
declare
  v_inv school_admin_invitations%rowtype;
  v_school schools%rowtype;
begin
  select * into v_inv
  from school_admin_invitations
  where token_hash = p_token_hash and status = 'PENDING'
  for update;

  if not found then
    raise exception 'INVALID_INVITATION';
  end if;

  if v_inv.expires_at < now() then
    update school_admin_invitations set status = 'EXPIRED' where id = v_inv.id;
    raise exception 'INVITATION_EXPIRED';
  end if;

  select * into v_school from schools where id = v_inv.school_id;
  if v_school.status in ('SUSPENDED', 'ARCHIVED') then
    raise exception 'SCHOOL_INACTIVE';
  end if;

  insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin)
  values (
    v_inv.school_id,
    v_inv.email,
    coalesce(nullif(trim(p_full_name), ''), v_inv.full_name),
    p_password_hash,
    'ACTIVE',
    true
  )
  on conflict (school_id, email) do update
    set password_hash = excluded.password_hash,
        full_name = excluded.full_name,
        status = 'ACTIVE',
        is_school_admin = true,
        updated_at = now();

  update school_admin_invitations
    set status = 'ACCEPTED', accepted_at = now()
    where id = v_inv.id;

  update schools
    set status = 'ACTIVE',
        activated_at = coalesce(activated_at, now()),
        updated_at = now()
    where id = v_inv.school_id;

  insert into audit_logs (actor_email, actor_role, school_id, action, target_type, target_id, result, metadata)
  values (
    v_inv.email,
    'SCHOOL_ADMIN',
    v_inv.school_id,
    'SCHOOL_ADMIN_INVITATION_ACCEPTED',
    'school_user',
    v_inv.school_id::text,
    'SUCCESS',
    jsonb_build_object('invitationId', v_inv.id)
  );

  return v_inv.school_id;
end $$;

revoke all on function platform_invitation_preview(text) from public;
revoke all on function platform_accept_invitation(text, text, text) from public;
grant execute on function platform_invitation_preview(text) to xyra_app;
grant execute on function platform_accept_invitation(text, text, text) to xyra_app;

-- =============================================================================
-- Reference data
-- =============================================================================
insert into platform_permissions (code, description) values
  ('platform.dashboard.view', 'View the platform dashboard and metrics'),
  ('platform.schools.view', 'View client schools and profiles'),
  ('platform.schools.create', 'Register and provision new client schools'),
  ('platform.schools.update', 'Edit school profile and configuration'),
  ('platform.schools.activate', 'Activate a provisioned school'),
  ('platform.schools.suspend', 'Suspend a school'),
  ('platform.schools.archive', 'Archive a school'),
  ('platform.invitations.manage', 'Issue or rotate School Administrator invitations'),
  ('platform.audit.view', 'Read the immutable platform audit trail'),
  ('platform.plans.view', 'View subscription plans'),
  ('platform.admins.manage', 'Manage platform administrator accounts')
on conflict (code) do nothing;

insert into platform_roles (code, name, description) values
  ('SUPER_ADMIN', 'Super Admin', 'Full control of the XyraTech platform'),
  ('PLATFORM_SUPPORT', 'Platform Support Admin', 'School operations support without billing or role control'),
  ('PLATFORM_FINANCE', 'Platform Finance Admin', 'Subscriptions and billing visibility'),
  ('PLATFORM_READ_ONLY', 'Platform Read-Only Admin', 'Read-only platform oversight')
on conflict (code) do nothing;

insert into platform_role_permissions (role_code, permission_code)
select 'SUPER_ADMIN', code from platform_permissions
on conflict do nothing;

insert into platform_role_permissions (role_code, permission_code) values
  ('PLATFORM_SUPPORT', 'platform.dashboard.view'),
  ('PLATFORM_SUPPORT', 'platform.schools.view'),
  ('PLATFORM_SUPPORT', 'platform.schools.update'),
  ('PLATFORM_SUPPORT', 'platform.schools.suspend'),
  ('PLATFORM_SUPPORT', 'platform.invitations.manage'),
  ('PLATFORM_SUPPORT', 'platform.audit.view'),
  ('PLATFORM_SUPPORT', 'platform.plans.view'),

  ('PLATFORM_FINANCE', 'platform.dashboard.view'),
  ('PLATFORM_FINANCE', 'platform.schools.view'),
  ('PLATFORM_FINANCE', 'platform.plans.view'),
  ('PLATFORM_FINANCE', 'platform.audit.view'),

  ('PLATFORM_READ_ONLY', 'platform.dashboard.view'),
  ('PLATFORM_READ_ONLY', 'platform.schools.view'),
  ('PLATFORM_READ_ONLY', 'platform.plans.view'),
  ('PLATFORM_READ_ONLY', 'platform.audit.view')
on conflict do nothing;

insert into subscription_plans (code, name, description, price_monthly, currency, max_users, max_students, modules) values
  ('STARTER', 'Starter', 'Core academics for a single campus', 4999, 'INR', 250, 500,
    '{ATTENDANCE,TIMETABLE,EXAMINATIONS,FEES,PARENT_PORTAL}'),
  ('STANDARD', 'Standard', 'Full academic and administration suite', 9999, 'INR', 1000, 2500,
    '{ATTENDANCE,TIMETABLE,EXAMINATIONS,FEES,PARENT_PORTAL,LIBRARY,TRANSPORT,PAYROLL}'),
  ('ENTERPRISE', 'Enterprise', 'Unlimited multi-section school operations', 19999, 'INR', null, null,
    '{ATTENDANCE,TIMETABLE,EXAMINATIONS,FEES,PARENT_PORTAL,LIBRARY,TRANSPORT,PAYROLL,HOSTEL,ANALYTICS}')
on conflict (code) do nothing;
