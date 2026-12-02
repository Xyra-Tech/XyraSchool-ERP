-- =============================================================================
-- XyraTech School ERP — Phase 2, 3 & 4 Schema
--   * Individual School Branding & Profile Columns on `schools`
--   * Central Feature Catalogue, Plan Features & Per-School Feature Overrides
--   * Extended Subscription Lifecycle, Grace Periods, Billing Invoices & Payments
-- =============================================================================

-- 1. Individual school branding & profile fields on existing `schools` table
alter table schools
  add column if not exists display_name      text,
  add column if not exists profile_image_url text,
  add column if not exists primary_color     text not null default '#0284c7',
  add column if not exists secondary_color   text not null default '#0f172a',
  add column if not exists tagline           text,
  add column if not exists description       text;

-- 2. Extend existing `subscription_plans`
alter table subscription_plans
  add column if not exists price_annual     numeric(12,2),
  add column if not exists billing_cycle    text not null default 'MONTHLY' check (billing_cycle in ('MONTHLY', 'ANNUAL', 'CUSTOM')),
  add column if not exists trial_days       int not null default 14,
  add column if not exists max_staff        int,
  add column if not exists storage_limit_mb int not null default 5120;

insert into subscription_plans (code, name, description, price_monthly, price_annual, billing_cycle, trial_days, max_users, max_students, max_staff, storage_limit_mb, modules, is_active)
values
  ('CUSTOM', 'Custom', 'Tailored institutional plan with custom limits and overrides.', 0, 0, 'CUSTOM', 30, null, null, null, 51200, array['ATTENDANCE','TIMETABLE','EXAMINATIONS','FEES','PARENT_PORTAL'], true)
on conflict (code) do nothing;

-- 3. Extend `subscriptions` lifecycle & limits
alter table subscriptions drop constraint if exists subscriptions_status_check;
alter table subscriptions
  add constraint subscriptions_status_check
  check (status in ('TRIAL', 'ACTIVE', 'PAYMENT_DUE', 'GRACE_PERIOD', 'OVERDUE', 'SUSPENDED', 'CANCELLED', 'EXPIRED', 'RENEWED'));

alter table subscriptions
  add column if not exists grace_ends_at        timestamptz,
  add column if not exists renewal_date         timestamptz,
  add column if not exists payment_status       text not null default 'PAID' check (payment_status in ('PAID', 'PENDING', 'OVERDUE', 'FAILED', 'TRIAL')),
  add column if not exists discount_pct         numeric(5,2) not null default 0,
  add column if not exists custom_student_limit int,
  add column if not exists custom_staff_limit   int;

-- 4. Central Feature Catalogue
create table if not exists feature_catalog (
  key           text primary key,
  name          text not null,
  description   text not null,
  category      text not null check (category in ('Academic', 'Administration', 'Finance', 'Other')),
  depends_on    text[] not null default '{}',
  is_available  boolean not null default true,
  default_limit int
);

insert into feature_catalog (key, name, description, category, depends_on) values
  ('students.manage',      'Student Management',      '360-degree student profiles, guardians & lifecycle',   'Academic',       '{}'),
  ('admissions.manage',    'Admissions CRM',          'Enquiries, follow-ups, interviews & conversion',       'Academic',       '{"students.manage"}'),
  ('academics.manage',     'Classes & Curriculum',    'Classes, sections, subjects, curriculum & outcomes',   'Academic',       '{}'),
  ('timetable.manage',     'Timetable Engine',        'Central timetable, swaps & substitute scheduling',     'Academic',       '{"academics.manage"}'),
  ('attendance.manage',    'Attendance Management',   'Daily student/staff attendance & corrections',         'Academic',       '{"students.manage"}'),
  ('homework.manage',      'Homework & Assignments',  'Assignments, submissions & teacher evaluation',        'Academic',       '{"academics.manage"}'),
  ('exams.manage',         'Examinations & Results',  'Exam schedules, marks moderation & report cards',      'Academic',       '{"academics.manage"}'),
  ('certificates.manage',  'Certificates & Records',  'Transfer, bonafide & achievement certificates',        'Academic',       '{"students.manage"}'),
  ('staff.manage',         'Staff & HOD Management',  'Staff directory, departments & role allocations',      'Administration', '{}'),
  ('hr.manage',            'HR & Leave Management',   'Leave requests, balances & onboarding records',        'Administration', '{"staff.manage"}'),
  ('hr.payroll',           'Payroll Processing',      'Salary structures, runs, approvals & payslips',        'Administration', '{"hr.manage"}'),
  ('finance.fees',         'Fees & Collection',       'Fee structures, instalments, concessions & receipts',  'Finance',        '{"students.manage"}'),
  ('finance.reports',      'Financial Reports',       'Daily cashbook, reconciliation & dues ageing',         'Finance',        '{"finance.fees"}'),
  ('library.manage',       'Library Management',      'Catalogue, issue, return & overdue fines',             'Other',          '{"students.manage"}'),
  ('transport.manage',     'Transport & Safety',      'Vehicles, routes, stops & student allocation',         'Other',          '{"students.manage"}'),
  ('communication.manage', 'Communication Hub',       'Announcements, circulars & parent messaging',          'Other',          '{}'),
  ('portal.parent',        'Parent Portal',           'Linked children, fees, attendance & service requests', 'Other',          '{"students.manage"}'),
  ('portal.student',       'Student Portal',          'Timetable, homework, results & study resources',       'Other',          '{"students.manage"}'),
  ('inventory.manage',     'Inventory & Assets',      'Stock, suppliers, assets & purchase workflows',        'Other',          '{}'),
  ('facilities.manage',    'Facilities & Maintenance','Buildings, rooms & maintenance work orders',           'Other',          '{}'),
  ('meals.manage',         'Food & Meal Management',  'Daily menus, meal subscriptions & allergy flags',      'Other',          '{"students.manage"}'),
  ('analytics.view',       'Analytics & Reports',     'School-wide academic, attendance & finance analytics', 'Other',          '{}')
on conflict (key) do nothing;

-- 5. Plan -> Feature Mapping
create table if not exists plan_features (
  plan_code   text not null references subscription_plans(code) on delete cascade,
  feature_key text not null references feature_catalog(key) on delete cascade,
  primary key (plan_code, feature_key)
);

-- STARTER features
insert into plan_features (plan_code, feature_key)
select 'STARTER', key from feature_catalog
where key in (
  'students.manage', 'academics.manage', 'timetable.manage', 'attendance.manage',
  'homework.manage', 'exams.manage', 'staff.manage', 'finance.fees',
  'communication.manage', 'portal.parent', 'portal.student'
) on conflict do nothing;

-- STANDARD features
insert into plan_features (plan_code, feature_key)
select 'STANDARD', key from feature_catalog
where key not in ('inventory.manage', 'facilities.manage', 'meals.manage', 'analytics.view')
on conflict do nothing;

-- ENTERPRISE gets every feature
insert into plan_features (plan_code, feature_key)
select 'ENTERPRISE', key from feature_catalog
on conflict do nothing;

-- 6. Per-School Feature Overrides (with optional temporary access expiry)
create table if not exists school_feature_overrides (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid not null references schools(id) on delete cascade,
  feature_key text not null references feature_catalog(key) on delete cascade,
  enabled     boolean not null,
  expires_at  timestamptz,
  reason      text,
  updated_by  text,
  updated_at  timestamptz not null default now(),
  unique (school_id, feature_key)
);

-- 7. Subscription Billing: Invoices, Payments & Lifecycle Events
create table if not exists subscription_invoices (
  id              uuid primary key default gen_random_uuid(),
  school_id       uuid not null references schools(id) on delete cascade,
  subscription_id uuid references subscriptions(id) on delete set null,
  invoice_number  text not null unique,
  plan_code       text not null,
  amount          numeric(12,2) not null,
  discount_amount numeric(12,2) not null default 0,
  net_amount      numeric(12,2) not null,
  status          text not null default 'PENDING' check (status in ('PENDING', 'PAID', 'OVERDUE', 'VOID', 'REFUNDED')),
  due_date        date not null,
  paid_at         timestamptz,
  created_at      timestamptz not null default now()
);

create table if not exists subscription_payments (
  id               uuid primary key default gen_random_uuid(),
  school_id        uuid not null references schools(id) on delete cascade,
  invoice_id       uuid references subscription_invoices(id) on delete set null,
  amount           numeric(12,2) not null,
  provider         text not null default 'MANUAL',
  provider_tx_id   text,
  idempotency_key  text not null unique,
  status           text not null default 'CAPTURED' check (status in ('CAPTURED', 'FAILED', 'REFUNDED')),
  recorded_by      text,
  paid_at          timestamptz not null default now()
);

create table if not exists subscription_events (
  id          bigserial primary key,
  school_id   uuid not null references schools(id) on delete cascade,
  event_type  text not null,
  actor_email text,
  details     jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now()
);

grant select, insert, update, delete on
  feature_catalog,
  plan_features,
  school_feature_overrides,
  subscription_invoices,
  subscription_payments
to xyra_app;
grant select, insert on subscription_events to xyra_app;
grant usage, select on sequence subscription_events_id_seq to xyra_app;
