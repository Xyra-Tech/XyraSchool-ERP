-- =============================================================================
-- XyraTech School ERP — Security Hardening, Trust/Group Controls,
-- Role-Based Feature Restrictions, Subscription Policies & i18n Persistence
-- =============================================================================

-- 1. Education Trusts / School Groups
create table if not exists school_groups (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  code             text not null unique,
  description      text not null default '',
  shared_plan_code text references subscription_plans(code) on delete set null,
  status           text not null default 'ACTIVE' check (status in ('ACTIVE', 'SUSPENDED', 'ARCHIVED')),
  created_by       uuid references platform_admins(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists school_group_memberships (
  id         uuid primary key default gen_random_uuid(),
  group_id   uuid not null references school_groups(id) on delete cascade,
  school_id  uuid not null unique references schools(id) on delete cascade,
  added_by   text,
  added_at   timestamptz not null default now()
);
create index if not exists school_group_memberships_group_idx on school_group_memberships(group_id);

create table if not exists school_group_feature_settings (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references school_groups(id) on delete cascade,
  feature_key text not null references feature_catalog(key) on delete cascade,
  enabled     boolean not null,
  expires_at  timestamptz,
  reason      text,
  updated_by  text,
  updated_at  timestamptz not null default now(),
  unique (group_id, feature_key)
);

create table if not exists school_group_audit_logs (
  id          bigserial primary key,
  group_id    uuid not null references school_groups(id) on delete cascade,
  actor_email text,
  action      text not null,
  target_id   text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

-- 2. Role-Based Feature Restrictions within a School
create table if not exists school_role_feature_restrictions (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references schools(id) on delete cascade,
  feature_key text not null references feature_catalog(key) on delete cascade,
  role_code   text not null,
  enabled     boolean not null,
  expires_at  timestamptz,
  reason      text,
  updated_by  text,
  updated_at  timestamptz not null default now(),
  unique (school_id, feature_key, role_code)
);
create index if not exists school_role_feat_school_idx on school_role_feature_restrictions(school_id, role_code);

create table if not exists role_restriction_history (
  id          bigserial primary key,
  school_id   uuid not null references schools(id) on delete cascade,
  feature_key text not null,
  role_code   text not null,
  enabled     boolean not null,
  expires_at  timestamptz,
  reason      text,
  actor_email text,
  created_at  timestamptz not null default now()
);
create index if not exists role_restriction_hist_school_idx on role_restriction_history(school_id, created_at desc);

-- 3. Configurable Subscription Policies
alter table subscriptions
  add column if not exists grace_period_days        int not null default 7,
  add column if not exists read_only_in_overdue     boolean not null default true,
  add column if not exists allow_self_record_export boolean not null default true;

-- 4. Per-User Language Preference & Portal Relationship Mapping
alter table platform_admins
  add column if not exists preferred_language text not null default 'en' check (preferred_language in ('en', 'ta'));

alter table school_users
  add column if not exists preferred_language text not null default 'en' check (preferred_language in ('en', 'ta')),
  add column if not exists linked_student_codes text[] not null default '{}';

alter table erp_students
  add column if not exists preferred_language text not null default 'en' check (preferred_language in ('en', 'ta'));

alter table erp_guardians
  add column if not exists preferred_language text not null default 'en' check (preferred_language in ('en', 'ta'));

-- 5. RLS Policies & Grants for xyra_app
alter table school_groups enable row level security;
alter table school_group_memberships enable row level security;
alter table school_group_feature_settings enable row level security;
alter table school_group_audit_logs enable row level security;
alter table school_role_feature_restrictions enable row level security;
alter table role_restriction_history enable row level security;

drop policy if exists school_groups_admin_all on school_groups;
create policy school_groups_admin_all on school_groups for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists school_group_memberships_admin_all on school_group_memberships;
create policy school_group_memberships_admin_all on school_group_memberships for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists school_group_feature_settings_admin_all on school_group_feature_settings;
create policy school_group_feature_settings_admin_all on school_group_feature_settings for all to xyra_app
  using (platform_is_admin()) with check (platform_is_admin());

drop policy if exists school_group_audit_logs_admin_read on school_group_audit_logs;
create policy school_group_audit_logs_admin_read on school_group_audit_logs for select to xyra_app
  using (platform_is_admin());

drop policy if exists school_group_audit_logs_admin_insert on school_group_audit_logs;
create policy school_group_audit_logs_admin_insert on school_group_audit_logs for insert to xyra_app
  with check (platform_is_admin());

drop policy if exists school_role_feature_restrictions_all on school_role_feature_restrictions;
create policy school_role_feature_restrictions_all on school_role_feature_restrictions for all to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id())
  with check (platform_is_admin());

drop policy if exists role_restriction_history_read on role_restriction_history;
create policy role_restriction_history_read on role_restriction_history for select to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id());

drop policy if exists role_restriction_history_insert on role_restriction_history;
create policy role_restriction_history_insert on role_restriction_history for insert to xyra_app
  with check (platform_is_admin());

grant select, insert, update, delete on
  school_groups,
  school_group_memberships,
  school_group_feature_settings,
  school_role_feature_restrictions
to xyra_app;

grant select, insert on
  school_group_audit_logs,
  role_restriction_history
to xyra_app;

grant usage, select on sequence
  school_group_audit_logs_id_seq,
  role_restriction_history_id_seq
to xyra_app;
