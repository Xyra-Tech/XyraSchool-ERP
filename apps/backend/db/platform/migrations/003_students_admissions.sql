-- =============================================================================
-- XyraTech School ERP — Phase 2 & Phase 3 Schema
--   * Campuses, Houses & Academic Calendar
--   * Student 360 Profile, Multiple Guardians, Documents & Lifecycle Events
--   * Admissions CRM: Enquiries, Follow-Ups, Applications & Conversion
-- =============================================================================

create table if not exists campuses (
  id          uuid primary key default gen_random_uuid(),
  school_id   text not null,
  code        text not null,
  name        text not null,
  address     text,
  city        text,
  is_primary  boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (school_id, code)
);

create table if not exists school_houses (
  id          uuid primary key default gen_random_uuid(),
  school_id   text not null,
  name        text not null,
  color_hex   text not null default '#0284c7',
  motto       text,
  created_at  timestamptz not null default now(),
  unique (school_id, name)
);

create table if not exists erp_students (
  id                     uuid primary key default gen_random_uuid(),
  school_id              text not null,
  student_code           text not null,
  admission_number       text not null,
  roll_number            text,
  first_name             text not null,
  last_name              text not null,
  gender                 text not null check (gender in ('Male', 'Female', 'Other')),
  date_of_birth          date not null,
  blood_group            text,
  nationality            text not null default 'Indian',
  house                  text,
  class_section_id       text not null,
  academic_year          text not null,
  admission_date         date not null default current_date,
  status                 text not null default 'ACTIVE'
                         check (status in ('ACTIVE', 'PROMOTED', 'TRANSFERRED', 'WITHDRAWN', 'ALUMNI')),
  email                  text,
  mobile                 text,
  address_json           jsonb not null default '{}'::jsonb,
  emergency_contact_json jsonb not null default '{}'::jsonb,
  medical_restricted     jsonb not null default '{}'::jsonb,
  previous_academic_json jsonb not null default '{}'::jsonb,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),
  unique (school_id, student_code),
  unique (school_id, admission_number)
);
create index if not exists erp_students_school_class_idx on erp_students(school_id, class_section_id, status);

create table if not exists erp_guardians (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  full_name    text not null,
  email        text,
  phone        text not null,
  relationship text not null,
  occupation   text,
  is_portal_enabled boolean not null default true,
  created_at   timestamptz not null default now()
);
create index if not exists erp_guardians_school_phone_idx on erp_guardians(school_id, phone);

create table if not exists student_guardians (
  student_id         uuid not null references erp_students(id) on delete cascade,
  guardian_id        uuid not null references erp_guardians(id) on delete cascade,
  school_id          text not null,
  is_primary         boolean not null default false,
  pickup_authorized  boolean not null default true,
  primary key (student_id, guardian_id)
);

create table if not exists student_documents (
  id          uuid primary key default gen_random_uuid(),
  school_id   text not null,
  student_id  uuid not null references erp_students(id) on delete cascade,
  doc_type    text not null,
  file_name   text not null,
  verified    boolean not null default false,
  uploaded_by text not null,
  created_at  timestamptz not null default now()
);

create table if not exists student_lifecycle_events (
  id           uuid primary key default gen_random_uuid(),
  school_id    text not null,
  student_id   uuid not null references erp_students(id) on delete cascade,
  event_type   text not null check (event_type in ('ADMITTED', 'PROMOTED', 'TRANSFERRED', 'WITHDRAWN', 'ALUMNI')),
  from_class   text,
  to_class     text,
  academic_year text not null,
  reason       text,
  actor_name   text not null,
  created_at   timestamptz not null default now()
);

create table if not exists admission_enquiries (
  id                   uuid primary key default gen_random_uuid(),
  school_id            text not null,
  enquiry_code         text not null,
  student_name         text not null,
  parent_name          text not null,
  parent_phone         text not null,
  parent_email         text,
  target_class         text not null,
  academic_year        text not null default '2026–2027',
  source               text not null check (source in ('ONLINE', 'WALK_IN', 'PHONE', 'WEBSITE', 'REFERRAL')),
  stage                text not null default 'NEW'
                       check (stage in ('NEW', 'CONTACTED', 'FOLLOW_UP', 'APPLIED', 'INTERVIEW_SCHEDULED', 'OFFERED', 'WAITLISTED', 'ADMITTED', 'REJECTED')),
  priority             text not null default 'MEDIUM' check (priority in ('LOW', 'MEDIUM', 'HIGH')),
  counsellor_name      text,
  next_follow_up_date  date,
  interview_date       timestamptz,
  interview_score      text,
  admission_fee_paid   boolean not null default false,
  converted_student_id uuid references erp_students(id) on delete set null,
  notes                text,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  unique (school_id, enquiry_code)
);
create index if not exists admission_enquiries_school_stage_idx on admission_enquiries(school_id, stage);
create index if not exists admission_enquiries_phone_idx on admission_enquiries(school_id, parent_phone);

create table if not exists admission_followups (
  id          uuid primary key default gen_random_uuid(),
  school_id   text not null,
  enquiry_id  uuid not null references admission_enquiries(id) on delete cascade,
  channel     text not null check (channel in ('CALL', 'WALK_IN', 'EMAIL', 'WHATSAPP', 'NOTE')),
  summary     text not null,
  outcome     text,
  next_date   date,
  actor_name  text not null,
  created_at  timestamptz not null default now()
);

grant select, insert, update, delete on
  campuses,
  school_houses,
  erp_students,
  erp_guardians,
  student_guardians,
  student_documents,
  student_lifecycle_events,
  admission_enquiries,
  admission_followups
to xyra_app;

alter table campuses enable row level security;
alter table school_houses enable row level security;
alter table erp_students enable row level security;
alter table erp_guardians enable row level security;
alter table student_guardians enable row level security;
alter table student_documents enable row level security;
alter table student_lifecycle_events enable row level security;
alter table admission_enquiries enable row level security;
alter table admission_followups enable row level security;

drop policy if exists campuses_tenant on campuses;
create policy campuses_tenant on campuses for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists houses_tenant on school_houses;
create policy houses_tenant on school_houses for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists students_tenant on erp_students;
create policy students_tenant on erp_students for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists guardians_tenant on erp_guardians;
create policy guardians_tenant on erp_guardians for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists sg_tenant on student_guardians;
create policy sg_tenant on student_guardians for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists sdoc_tenant on student_documents;
create policy sdoc_tenant on student_documents for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists slife_tenant on student_lifecycle_events;
create policy slife_tenant on student_lifecycle_events for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists enq_tenant on admission_enquiries;
create policy enq_tenant on admission_enquiries for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
drop policy if exists fu_tenant on admission_followups;
create policy fu_tenant on admission_followups for all to xyra_app using (school_id = current_school_id()) with check (school_id = current_school_id());
