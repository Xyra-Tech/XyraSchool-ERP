-- =============================================================================
-- XyraTech School ERP — Phase 6–10 Schema
--   * Parent Self-Service Requests & Consent Forms
--   * Food & Meal Plans (Restricted Allergy Flags + Opt-In/Out)
--   * Transport Vehicles & Trip Manifests
--   * Library Catalogue & Circulation
--   * Inventory, Assets & Workflow-Gated Purchase Requests
--   * Facilities & Maintenance Tracking
-- =============================================================================

create table if not exists parent_service_requests (
  id                   uuid primary key default gen_random_uuid(),
  school_id            text not null,
  student_id           text not null,
  parent_user_id       text not null,
  parent_name          text not null,
  category             text not null check (category in ('ABSENCE_NOTE', 'CERTIFICATE', 'DOCUMENT', 'PTM_APPOINTMENT', 'TRANSPORT_CHANGE', 'FEE_QUERY', 'INFO_CORRECTION', 'CONSENT_FORM', 'GENERAL')),
  title                text not null,
  details              text not null,
  requested_date       date,
  status               text not null default 'SUBMITTED' check (status in ('SUBMITTED', 'IN_REVIEW', 'APPROVED', 'REJECTED', 'COMPLETED')),
  resolution_note      text,
  workflow_instance_id uuid references workflow_instances(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists psr_school_parent_idx on parent_service_requests(school_id, parent_user_id);

create table if not exists meal_plans (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  day_of_week  text not null,
  meal_type    text not null check (meal_type in ('BREAKFAST', 'LUNCH', 'SNACK')),
  menu_items   text not null,
  monthly_fee  numeric(10,2) not null default 0,
  created_at   timestamptz not null default now()
);

create table if not exists student_meal_subscriptions (
  id                  uuid primary key default gen_random_uuid(),
  school_id           text not null,
  student_code        text not null,
  opted_in            boolean not null default true,
  dietary_preference  text not null default 'VEG',
  allergy_restricted  text,
  updated_at          timestamptz not null default now(),
  unique (school_id, student_code)
);

create table if not exists library_books (
  id               uuid primary key default gen_random_uuid(),
  school_id        text not null,
  isbn             text not null,
  title            text not null,
  author           text not null,
  category         text not null,
  total_copies     int not null default 1 check (total_copies >= 0),
  available_copies int not null default 1 check (available_copies >= 0),
  created_at       timestamptz not null default now(),
  unique (school_id, isbn)
);

create table if not exists library_circulation (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  book_id      uuid not null references library_books(id) on delete cascade,
  borrower_id  text not null,
  borrower_type text not null check (borrower_type in ('STUDENT', 'STAFF')),
  issued_at    timestamptz not null default now(),
  due_date     date not null,
  returned_at  timestamptz,
  fine_amount  numeric(10,2) not null default 0,
  status       text not null default 'ISSUED' check (status in ('ISSUED', 'RETURNED', 'OVERDUE'))
);

create table if not exists inventory_items (
  id             uuid primary key default gen_random_uuid(),
  school_id      text not null,
  sku            text not null,
  name           text not null,
  category       text not null,
  quantity       int not null default 0 check (quantity >= 0),
  reorder_level  int not null default 5,
  supplier_name  text,
  unit_cost      numeric(10,2) not null default 0,
  updated_at     timestamptz not null default now(),
  unique (school_id, sku)
);

create table if not exists purchase_requests (
  id                   uuid primary key default gen_random_uuid(),
  school_id            text not null,
  item_name            text not null,
  quantity             int not null check (quantity > 0),
  estimated_cost       numeric(12,2) not null check (estimated_cost >= 0),
  justification        text not null,
  workflow_instance_id uuid references workflow_instances(id) on delete set null,
  status               text not null default 'PENDING' check (status in ('PENDING', 'APPROVED', 'REJECTED', 'ORDERED', 'RECEIVED')),
  requested_by         text not null,
  created_at           timestamptz not null default now()
);

create table if not exists maintenance_requests (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  building     text not null,
  room_code    text not null,
  issue_title  text not null,
  priority     text not null default 'NORMAL' check (priority in ('LOW', 'NORMAL', 'HIGH', 'URGENT')),
  assigned_to  text,
  status       text not null default 'OPEN' check (status in ('OPEN', 'IN_PROGRESS', 'COMPLETED')),
  reported_by  text not null,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

grant select, insert, update, delete on
  parent_service_requests,
  meal_plans,
  student_meal_subscriptions,
  library_books,
  library_circulation,
  inventory_items,
  purchase_requests,
  maintenance_requests
to xyra_app;

alter table parent_service_requests enable row level security;
alter table meal_plans enable row level security;
alter table student_meal_subscriptions enable row level security;
alter table library_books enable row level security;
alter table library_circulation enable row level security;
alter table inventory_items enable row level security;
alter table purchase_requests enable row level security;
alter table maintenance_requests enable row level security;

drop policy if exists psr_tenant on parent_service_requests;
create policy psr_tenant on parent_service_requests for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists mp_tenant on meal_plans;
create policy mp_tenant on meal_plans for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists sms_tenant on student_meal_subscriptions;
create policy sms_tenant on student_meal_subscriptions for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists lb_tenant on library_books;
create policy lb_tenant on library_books for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists lc_tenant on library_circulation;
create policy lc_tenant on library_circulation for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists inv_tenant on inventory_items;
create policy inv_tenant on inventory_items for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists pr_tenant on purchase_requests;
create policy pr_tenant on purchase_requests for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists mr_tenant on maintenance_requests;
create policy mr_tenant on maintenance_requests for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
