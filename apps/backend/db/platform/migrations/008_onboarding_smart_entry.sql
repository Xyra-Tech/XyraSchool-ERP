-- =============================================================================
-- XyraTech School ERP — Smart Data Entry & Easy School Onboarding Schema
--   * Onboarding Wizard Progress & School Policies (auto-admission#, DOB policy)
--   * Flexible Section-Based Student Profiles (8 sections + completion %)
--   * Verified Parent & Sibling Relationships
--   * Bulk Import Job Tracking & Idempotency
--   * Tokenized Parent Self-Registration Links & Verification Submissions
-- =============================================================================

-- 1. Extend erp_students for gradual section-based entry & quick add
alter table erp_students
  alter column date_of_birth drop not null,
  drop constraint if exists erp_students_gender_check,
  add column if not exists transport_json jsonb not null default '{}'::jsonb,
  add column if not exists additional_json jsonb not null default '{}'::jsonb,
  add column if not exists profile_completion_pct int not null default 0,
  add column if not exists profile_sections_json jsonb not null default '{}'::jsonb;

alter table erp_students
  add constraint erp_students_gender_check
  check (gender in ('Male', 'Female', 'Other', 'Unspecified'));

-- Update student lifecycle events constraint to support profile updates too
alter table student_lifecycle_events drop constraint if exists student_lifecycle_events_event_type_check;
alter table student_lifecycle_events
  add constraint student_lifecycle_events_event_type_check
  check (event_type in ('ADMITTED', 'PROMOTED', 'TRANSFERRED', 'WITHDRAWN', 'ALUMNI', 'PROFILE_UPDATED', 'GUARDIAN_LINKED', 'DOCUMENT_ADDED'));

-- 2. Extend erp_guardians for verification & sibling linking
alter table erp_guardians
  add column if not exists is_verified boolean not null default false,
  add column if not exists verified_at timestamptz,
  add column if not exists address text,
  add column if not exists alternate_phone text;

-- 3. Extend student_documents for safe attachment metadata & OCR extraction review
alter table student_documents
  add column if not exists mime_type text,
  add column if not exists file_size int,
  add column if not exists content_url text,
  add column if not exists notes text,
  add column if not exists ocr_extracted_json jsonb;

-- 4. School Onboarding Progress & Admissions Policies
create table if not exists school_onboarding_progress (
  school_id                   text primary key,
  current_step                int not null default 0,
  completed_steps             text[] not null default '{}',
  skipped_steps               text[] not null default '{}',
  completion_pct              int not null default 0,
  data_json                   jsonb not null default '{}'::jsonb,
  auto_generate_admission_no  boolean not null default true,
  require_dob_on_quick_add    boolean not null default false,
  updated_by                  text,
  updated_at                  timestamptz not null default now()
);

-- 5. Bulk Student Import Jobs
create table if not exists bulk_import_jobs (
  id              uuid primary key default gen_random_uuid(),
  school_id       text not null,
  entity_type     text not null default 'STUDENT',
  file_name       text not null,
  idempotency_key text not null,
  total_rows      int not null,
  success_count   int not null,
  failed_count    int not null,
  skipped_count   int not null default 0,
  errors_json     jsonb not null default '[]'::jsonb,
  created_by      text not null,
  created_at      timestamptz not null default now(),
  unique (school_id, idempotency_key)
);
create index if not exists bulk_import_jobs_school_idx on bulk_import_jobs(school_id, created_at desc);

-- 6. Parent Self-Registration Links & Admin-Verified Submissions
create table if not exists parent_registration_tokens (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  token_hash   text not null unique,
  label        text not null default 'Admissions Link',
  target_class text,
  max_uses     int not null default 50,
  uses_count   int not null default 0,
  expires_at   timestamptz not null,
  is_active    boolean not null default true,
  created_by   text not null,
  created_at   timestamptz not null default now()
);
create index if not exists parent_reg_tokens_school_idx on parent_registration_tokens(school_id, created_at desc);

create table if not exists parent_registration_submissions (
  id                   uuid primary key default gen_random_uuid(),
  school_id            text not null,
  token_id             uuid references parent_registration_tokens(id) on delete set null,
  tracking_code        text not null unique,
  student_name         text not null,
  date_of_birth        date,
  gender               text default 'Unspecified',
  target_class         text not null,
  guardian_name        text not null,
  guardian_phone       text not null,
  guardian_email       text,
  relationship         text not null default 'Parent',
  payload_json         jsonb not null default '{}'::jsonb,
  documents_json       jsonb not null default '[]'::jsonb,
  status               text not null default 'SUBMITTED'
                       check (status in ('SUBMITTED', 'UNDER_REVIEW', 'APPROVED', 'REJECTED')),
  review_reason        text,
  reviewed_by          text,
  reviewed_at          timestamptz,
  converted_student_id uuid references erp_students(id) on delete set null,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index if not exists parent_reg_sub_school_idx on parent_registration_submissions(school_id, status, created_at desc);

-- 7. Grants & Tenant RLS
grant select, insert, update, delete on
  school_onboarding_progress,
  bulk_import_jobs,
  parent_registration_tokens,
  parent_registration_submissions
to xyra_app;

alter table school_onboarding_progress enable row level security;
alter table bulk_import_jobs enable row level security;
alter table parent_registration_tokens enable row level security;
alter table parent_registration_submissions enable row level security;

drop policy if exists onboarding_tenant on school_onboarding_progress;
create policy onboarding_tenant on school_onboarding_progress for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists bulk_import_tenant on bulk_import_jobs;
create policy bulk_import_tenant on bulk_import_jobs for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists reg_tokens_tenant on parent_registration_tokens;
create policy reg_tokens_tenant on parent_registration_tokens for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());

drop policy if exists reg_sub_tenant on parent_registration_submissions;
create policy reg_sub_tenant on parent_registration_submissions for all to xyra_app
  using (school_id = current_school_id()) with check (school_id = current_school_id());
