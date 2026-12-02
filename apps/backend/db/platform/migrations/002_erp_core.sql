-- =============================================================================
-- XyraTech School ERP — Phase 0 & Phase 1 Core Schema
--   * Unified School User Roles & Persistent Sessions
--   * Central Workflow Engine (Definitions, Instances, Tasks, Immutable History)
--   * Notifications, Transactional Outbox & School-Scoped Audit Logs
-- =============================================================================

-- 1. Extend school_users to support all school roles & permission flags
alter table school_users
  add column if not exists role text not null default 'ADMINISTRATIVE_STAFF',
  add column if not exists designation text not null default 'School Administrator',
  add column if not exists department text,
  add column if not exists mobile text,
  add column if not exists username text,
  add column if not exists employee_id text,
  add column if not exists permissions_json jsonb not null default '{}'::jsonb;

create index if not exists school_users_email_idx on school_users(email);
create index if not exists school_users_role_idx on school_users(school_id, role);

-- 2. Persistent school & portal sessions (replaces volatile in-memory-only tokens)
create table if not exists school_sessions (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  user_id      text not null,
  user_type    text not null check (user_type in ('STAFF', 'PORTAL')),
  role         text not null,
  token_hash   text not null unique,
  user_json    jsonb,
  ip_address   text,
  user_agent   text,
  expires_at   timestamptz not null,
  revoked_at   timestamptz,
  created_at   timestamptz not null default now()
);

create index if not exists school_sessions_token_idx on school_sessions(token_hash) where revoked_at is null;
create index if not exists school_sessions_user_idx on school_sessions(school_id, user_id);

-- 3. Central Workflow Engine: Versioned Definitions
create table if not exists workflow_definitions (
  id            uuid primary key default gen_random_uuid(),
  school_id     text not null,
  code          text not null,
  name          text not null,
  module        text not null,
  version       int not null default 1,
  is_active     boolean not null default true,
  steps_json    jsonb not null default '[]'::jsonb,
  created_by    text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (school_id, code, version)
);

create index if not exists workflow_definitions_school_idx on workflow_definitions(school_id, module, is_active);

-- 4. Central Workflow Engine: Instances
create table if not exists workflow_instances (
  id                  uuid primary key default gen_random_uuid(),
  school_id           text not null,
  definition_id       uuid references workflow_definitions(id) on delete set null,
  workflow_code       text not null,
  module              text not null,
  entity_type         text not null,
  entity_id           text not null,
  title               text not null,
  summary             text not null default '',
  status              text not null default 'PENDING'
                      check (status in ('PENDING', 'IN_REVIEW', 'RETURNED', 'APPROVED', 'REJECTED', 'WITHDRAWN', 'ESCALATED')),
  current_step_index  int not null default 0,
  requester_id        text not null,
  requester_name      text not null,
  requester_role      text not null,
  department          text,
  priority            text not null default 'NORMAL' check (priority in ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  due_at              timestamptz,
  payload_json        jsonb not null default '{}'::jsonb,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists workflow_instances_school_status_idx on workflow_instances(school_id, status);
create index if not exists workflow_instances_requester_idx on workflow_instances(school_id, requester_id);
create index if not exists workflow_instances_entity_idx on workflow_instances(school_id, entity_type, entity_id);

-- 5. Central Workflow Engine: Tasks (Awaiting Me / Delegated / Completed)
create table if not exists workflow_tasks (
  id                   uuid primary key default gen_random_uuid(),
  school_id            text not null,
  instance_id          uuid not null references workflow_instances(id) on delete cascade,
  step_index           int not null,
  step_name            text not null,
  assignee_role        text,
  assignee_department  text,
  assignee_user_id     text,
  delegated_to_user_id text,
  status               text not null default 'PENDING'
                       check (status in ('PENDING', 'APPROVED', 'REJECTED', 'RETURNED', 'SKIPPED', 'DELEGATED', 'WITHDRAWN')),
  decision_reason      text,
  comment              text,
  decided_by           text,
  decided_by_name      text,
  decided_at           timestamptz,
  due_at               timestamptz,
  created_at           timestamptz not null default now()
);

create index if not exists workflow_tasks_pending_idx on workflow_tasks(school_id, status, assignee_role);
create index if not exists workflow_tasks_instance_idx on workflow_tasks(instance_id);

-- 6. Central Workflow Engine: Immutable Append-Only History
create table if not exists workflow_history (
  id            bigserial primary key,
  school_id     text not null,
  instance_id   uuid not null references workflow_instances(id) on delete cascade,
  task_id       uuid references workflow_tasks(id) on delete set null,
  action        text not null,
  actor_id      text not null,
  actor_name    text not null,
  actor_role    text not null,
  reason        text,
  comment       text,
  metadata      jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now()
);

create index if not exists workflow_history_instance_idx on workflow_history(instance_id, created_at);

-- 7. Unified In-App Notifications
create table if not exists erp_notifications (
  id                 uuid primary key default gen_random_uuid(),
  school_id          text not null,
  recipient_user_id  text,
  recipient_role     text,
  category           text not null,
  title              text not null,
  message            text not null,
  link_path          text,
  is_read            boolean not null default false,
  read_at            timestamptz,
  created_at         timestamptz not null default now()
);

create index if not exists erp_notifications_recipient_idx on erp_notifications(school_id, recipient_user_id, is_read);

-- 8. Transactional Outbox for Email / SMS / WhatsApp / Push Adapters
create table if not exists erp_outbox_events (
  id            uuid primary key default gen_random_uuid(),
  school_id     text not null,
  channel       text not null check (channel in ('EMAIL', 'SMS', 'WHATSAPP', 'PUSH', 'WEBHOOK')),
  recipient     text not null,
  subject       text,
  payload_json  jsonb not null default '{}'::jsonb,
  status        text not null default 'PENDING' check (status in ('PENDING', 'SENT', 'FAILED', 'SKIPPED_UNCONFIGURED')),
  attempts      int not null default 0,
  last_error    text,
  created_at    timestamptz not null default now(),
  processed_at  timestamptz
);

create index if not exists erp_outbox_status_idx on erp_outbox_events(school_id, status);

-- 9. Persistent School-Scoped Audit Logs
create table if not exists erp_audit_logs (
  id              bigserial primary key,
  school_id       text not null,
  actor_id        text not null,
  actor_name      text not null,
  actor_role      text not null,
  category        text not null,
  action          text not null,
  target_type     text not null,
  target_id       text not null,
  previous_value  text,
  new_value       text,
  reason          text,
  ip_address      text,
  created_at      timestamptz not null default now()
);

create index if not exists erp_audit_logs_school_idx on erp_audit_logs(school_id, created_at desc);

-- Grants for xyra_app role
grant select, insert, update, delete on
  school_sessions,
  workflow_definitions,
  workflow_instances,
  workflow_tasks,
  erp_notifications,
  erp_outbox_events
to xyra_app;

grant select, insert on workflow_history, erp_audit_logs to xyra_app;
grant usage, select on sequence workflow_history_id_seq, erp_audit_logs_id_seq to xyra_app;

-- Row-Level Security for tenant isolation on school-scoped tables
create or replace function current_school_id() returns text language sql stable as $$
  select nullif(current_setting('app.school_id', true), '')
$$;

alter table workflow_definitions enable row level security;
alter table workflow_instances enable row level security;
alter table workflow_tasks enable row level security;
alter table workflow_history enable row level security;
alter table erp_notifications enable row level security;
alter table erp_outbox_events enable row level security;
alter table erp_audit_logs enable row level security;

drop policy if exists wf_def_tenant on workflow_definitions;
create policy wf_def_tenant on workflow_definitions for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists wf_inst_tenant on workflow_instances;
create policy wf_inst_tenant on workflow_instances for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists wf_task_tenant on workflow_tasks;
create policy wf_task_tenant on workflow_tasks for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists wf_hist_tenant on workflow_history;
create policy wf_hist_tenant on workflow_history for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists notif_tenant on erp_notifications;
create policy notif_tenant on erp_notifications for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists outbox_tenant on erp_outbox_events;
create policy outbox_tenant on erp_outbox_events for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists audit_tenant on erp_audit_logs;
create policy audit_tenant on erp_audit_logs for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());
