-- =============================================================================
-- XyraTech School ERP — Phase 4 & Phase 5 Schema
--   * Curriculum & Learning Outcomes
--   * Fee Categories, Structures, Student Ledgers, Payments, Webhooks & Refunds
--   * Per-School Integration Provider Configurations
-- =============================================================================

create table if not exists academic_curriculum (
  id                uuid primary key default gen_random_uuid(),
  school_id         text not null,
  academic_year     text not null,
  class_section_id  text not null,
  subject_code      text not null,
  subject_name      text not null,
  unit_title        text not null,
  learning_outcomes text not null,
  completion_pct    int not null default 0 check (completion_pct between 0 and 100),
  updated_by        text not null,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);
create index if not exists curriculum_school_class_idx on academic_curriculum(school_id, class_section_id);

create table if not exists fee_structures (
  id               uuid primary key default gen_random_uuid(),
  school_id        text not null,
  academic_year    text not null,
  class_section_id text not null,
  category         text not null,
  amount           numeric(12,2) not null check (amount >= 0),
  due_date         date not null,
  late_fee_per_day numeric(10,2) not null default 0,
  created_at       timestamptz not null default now()
);
create index if not exists fee_structures_school_idx on fee_structures(school_id, academic_year);

create table if not exists fee_payments (
  id               uuid primary key default gen_random_uuid(),
  school_id        text not null,
  student_code     text not null,
  receipt_number   text not null,
  amount           numeric(12,2) not null check (amount > 0),
  payment_mode     text not null check (payment_mode in ('CASH', 'CHEQUE', 'BANK_TRANSFER', 'UPI', 'CARD', 'NETBANKING')),
  gateway_provider text,
  gateway_tx_id    text,
  idempotency_key  text not null,
  status           text not null default 'CAPTURED' check (status in ('CAPTURED', 'PENDING', 'FAILED', 'REFUNDED')),
  collected_by     text not null,
  notes            text,
  paid_at          timestamptz not null default now(),
  unique (school_id, receipt_number),
  unique (school_id, idempotency_key)
);
create index if not exists fee_payments_school_idx on fee_payments(school_id, paid_at desc);

create table if not exists payment_webhook_events (
  id              uuid primary key default gen_random_uuid(),
  school_id       text not null,
  provider        text not null,
  event_id        text not null,
  signature_valid boolean not null default false,
  payload_json    jsonb not null default '{}'::jsonb,
  processed_at    timestamptz not null default now(),
  unique (provider, event_id)
);

create table if not exists fee_refunds (
  id                   uuid primary key default gen_random_uuid(),
  school_id            text not null,
  payment_id           uuid not null references fee_payments(id) on delete restrict,
  student_code         text not null,
  amount               numeric(12,2) not null check (amount > 0),
  reason               text not null,
  workflow_instance_id uuid references workflow_instances(id) on delete set null,
  status               text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED', 'PROCESSED')),
  requested_by         text not null,
  created_at           timestamptz not null default now()
);

create table if not exists school_integrations (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  category     text not null check (category in ('PAYMENT', 'SMS', 'WHATSAPP', 'EMAIL', 'PUSH', 'GPS', 'RFID', 'BIOMETRIC', 'ACCOUNTING')),
  provider     text not null,
  mode         text not null default 'NOT_CONFIGURED' check (mode in ('NOT_CONFIGURED', 'SANDBOX', 'LIVE')),
  config_json  jsonb not null default '{}'::jsonb,
  updated_by   text not null,
  updated_at   timestamptz not null default now(),
  unique (school_id, category)
);

grant select, insert, update, delete on
  academic_curriculum,
  fee_structures,
  fee_payments,
  payment_webhook_events,
  fee_refunds,
  school_integrations
to xyra_app;

alter table academic_curriculum enable row level security;
alter table fee_structures enable row level security;
alter table fee_payments enable row level security;
alter table payment_webhook_events enable row level security;
alter table fee_refunds enable row level security;
alter table school_integrations enable row level security;

drop policy if exists cur_tenant on academic_curriculum;
create policy cur_tenant on academic_curriculum for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists fs_tenant on fee_structures;
create policy fs_tenant on fee_structures for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists fp_tenant on fee_payments;
create policy fp_tenant on fee_payments for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists pw_tenant on payment_webhook_events;
create policy pw_tenant on payment_webhook_events for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists fr_tenant on fee_refunds;
create policy fr_tenant on fee_refunds for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists si_tenant on school_integrations;
create policy si_tenant on school_integrations for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
