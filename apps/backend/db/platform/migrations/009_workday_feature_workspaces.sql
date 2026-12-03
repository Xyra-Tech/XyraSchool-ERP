-- =============================================================================
-- XyraTech School ERP — Workday-Inspired Module & Workspace Configuration
--   * Fixes tenant-scoped RLS for school_users so School Admins can manage accounts
--   * Organises feature_catalog into 17 canonical ERP module categories + hostel.manage
--   * Adds School Module Settings, Configurable Workspaces & Module Actions,
--     Per-User Feature Exceptions, and Feature Configuration Audit History
-- =============================================================================

-- 1. Allow authenticated school admins / school-scoped transactions to read & manage
--    only their own school's rows in school_users under strict RLS.
drop policy if exists school_users_admin_all on school_users;
drop policy if exists school_users_tenant_all on school_users;
create policy school_users_tenant_all on school_users for all to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id())
  with check (platform_is_admin() or school_id::text = current_school_id());

-- 2. Extend feature_catalog with Workday module categories and Hostel module
alter table feature_catalog
  add column if not exists module_category text,
  add column if not exists sort_order integer not null default 100;

insert into feature_catalog (key, name, description, category, depends_on, is_available, module_category, sort_order) values
  ('hostel.manage', 'Hostel Management', 'Hostel wings, room allocations, wardens & residential safety', 'Other', '{"students.manage"}', true, 'Hostel', 130)
on conflict (key) do update
  set name = excluded.name,
      description = excluded.description,
      module_category = excluded.module_category,
      sort_order = excluded.sort_order;

update feature_catalog set module_category = 'Academic Management',     sort_order = 10  where key = 'academics.manage';
update feature_catalog set module_category = 'Academic Management',     sort_order = 15  where key = 'homework.manage';
update feature_catalog set module_category = 'Student Management',      sort_order = 20  where key = 'students.manage';
update feature_catalog set module_category = 'Student Management',      sort_order = 25  where key = 'portal.student';
update feature_catalog set module_category = 'Staff Management',        sort_order = 30  where key = 'staff.manage';
update feature_catalog set module_category = 'Attendance Management',   sort_order = 40  where key = 'attendance.manage';
update feature_catalog set module_category = 'Examinations & Results',  sort_order = 50  where key = 'exams.manage';
update feature_catalog set module_category = 'Timetable Management',    sort_order = 60  where key = 'timetable.manage';
update feature_catalog set module_category = 'Admissions',              sort_order = 70  where key = 'admissions.manage';
update feature_catalog set module_category = 'Fee & Finance Management',sort_order = 80  where key = 'finance.fees';
update feature_catalog set module_category = 'Fee & Finance Management',sort_order = 85  where key = 'finance.reports';
update feature_catalog set module_category = 'Human Resources',         sort_order = 90  where key = 'hr.manage';
update feature_catalog set module_category = 'Payroll',                 sort_order = 100 where key = 'hr.payroll';
update feature_catalog set module_category = 'Library',                 sort_order = 110 where key = 'library.manage';
update feature_catalog set module_category = 'Transport',               sort_order = 120 where key = 'transport.manage';
update feature_catalog set module_category = 'Hostel',                  sort_order = 130 where key = 'hostel.manage';
update feature_catalog set module_category = 'Hostel',                  sort_order = 135 where key = 'meals.manage';
update feature_catalog set module_category = 'Inventory',               sort_order = 140 where key = 'inventory.manage';
update feature_catalog set module_category = 'Inventory',               sort_order = 145 where key = 'facilities.manage';
update feature_catalog set module_category = 'Communication',           sort_order = 150 where key = 'communication.manage';
update feature_catalog set module_category = 'Communication',           sort_order = 155 where key = 'portal.parent';
update feature_catalog set module_category = 'Certificates & Records',  sort_order = 160 where key = 'certificates.manage';
update feature_catalog set module_category = 'Reports & Analytics',     sort_order = 170 where key = 'analytics.view';

insert into plan_features (plan_code, feature_key)
select plan_code, 'hostel.manage'
from (values ('STANDARD'), ('ENTERPRISE'), ('CUSTOM')) as p(plan_code)
on conflict do nothing;

-- 3. School-level Module Activation & Config (distinct from Super Admin commercial overrides)
create table if not exists school_module_settings (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references schools(id) on delete cascade,
  feature_key text not null references feature_catalog(key) on delete cascade,
  enabled     boolean not null default true,
  config_json jsonb not null default '{}'::jsonb,
  reason      text,
  updated_by  text,
  updated_at  timestamptz not null default now(),
  unique (school_id, feature_key)
);
create index if not exists school_mod_settings_school_idx on school_module_settings(school_id);

-- 4. Configurable Workspaces (templates & school-customised workspaces)
create table if not exists school_workspaces (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references schools(id) on delete cascade,
  code        text not null,
  name        text not null,
  description text not null default '',
  base_role   text not null,
  is_system   boolean not null default false,
  is_active   boolean not null default true,
  created_by  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (school_id, code)
);
create index if not exists school_workspaces_school_idx on school_workspaces(school_id, base_role);

create table if not exists school_workspace_modules (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references schools(id) on delete cascade,
  workspace_id uuid not null references school_workspaces(id) on delete cascade,
  feature_key  text not null references feature_catalog(key) on delete cascade,
  enabled      boolean not null default true,
  actions_json jsonb not null default '{"view":true,"create":false,"edit":false,"approve":false,"publish":false,"export":false}'::jsonb,
  reason       text,
  updated_by   text,
  updated_at   timestamptz not null default now(),
  unique (workspace_id, feature_key)
);
create index if not exists school_ws_mod_lookup_idx on school_workspace_modules(school_id, workspace_id, feature_key);

-- 5. User workspace assignment & per-user restrictive exceptions
alter table school_users
  add column if not exists workspace_id uuid references school_workspaces(id) on delete set null;

create table if not exists school_user_feature_overrides (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references schools(id) on delete cascade,
  user_id      uuid not null references school_users(id) on delete cascade,
  feature_key  text not null references feature_catalog(key) on delete cascade,
  enabled      boolean,
  actions_json jsonb,
  reason       text,
  updated_by   text,
  updated_at   timestamptz not null default now(),
  unique (user_id, feature_key)
);
create index if not exists school_user_ovr_lookup_idx on school_user_feature_overrides(school_id, user_id);

-- 6. Auditable Configuration History (actor, school, previous value, new value, timestamp, reason)
create table if not exists feature_configuration_history (
  id             bigserial primary key,
  school_id      uuid not null references schools(id) on delete cascade,
  scope          text not null check (scope in ('SCHOOL_MODULE', 'WORKSPACE', 'WORKSPACE_MODULE', 'USER_PERMISSION', 'GROUP', 'PLAN', 'ROLE_RESTRICTION')),
  target_id      text not null,
  target_name    text,
  feature_key    text,
  actor_id       text,
  actor_email    text,
  actor_role     text,
  previous_value jsonb,
  new_value      jsonb,
  reason         text,
  created_at     timestamptz not null default now()
);
create index if not exists feat_cfg_hist_school_idx on feature_configuration_history(school_id, created_at desc);

-- 7. Grants & Strict Tenant-Scoped RLS Policies
grant select, insert, update, delete on
  school_module_settings,
  school_workspaces,
  school_workspace_modules,
  school_user_feature_overrides
to xyra_app;
grant select, insert on feature_configuration_history to xyra_app;
grant usage, select on sequence feature_configuration_history_id_seq to xyra_app;

alter table school_module_settings enable row level security;
alter table school_workspaces enable row level security;
alter table school_workspace_modules enable row level security;
alter table school_user_feature_overrides enable row level security;
alter table feature_configuration_history enable row level security;

drop policy if exists sms_school_mod_tenant on school_module_settings;
create policy sms_school_mod_tenant on school_module_settings for all to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id())
  with check (platform_is_admin() or school_id::text = current_school_id());

drop policy if exists sw_tenant on school_workspaces;
create policy sw_tenant on school_workspaces for all to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id())
  with check (platform_is_admin() or school_id::text = current_school_id());

drop policy if exists swm_tenant on school_workspace_modules;
create policy swm_tenant on school_workspace_modules for all to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id())
  with check (platform_is_admin() or school_id::text = current_school_id());

drop policy if exists sufo_tenant on school_user_feature_overrides;
create policy sufo_tenant on school_user_feature_overrides for all to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id())
  with check (platform_is_admin() or school_id::text = current_school_id());

drop policy if exists fch_read_tenant on feature_configuration_history;
create policy fch_read_tenant on feature_configuration_history for select to xyra_app
  using (platform_is_admin() or school_id::text = current_school_id());

drop policy if exists fch_insert_tenant on feature_configuration_history;
create policy fch_insert_tenant on feature_configuration_history for insert to xyra_app
  with check (platform_is_admin() or school_id::text = current_school_id());
