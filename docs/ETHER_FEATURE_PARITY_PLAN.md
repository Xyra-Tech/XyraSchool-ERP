# XyraTech School ERP — Feature Parity Plan

## Purpose
Use the publicly advertised Ether School ERP capabilities as a feature reference for XyraTech. Build original XyraTech workflows, UI, APIs, and data models. Do not copy Ether branding, assets, text, or interface. This document is a delivery plan, not a claim that every feature is already implemented.

Reference pages reviewed:
- https://www.joinether.in/school-erp-software
- https://www.joinether.in/admin
- https://www.joinether.in/enrol
- https://www.joinether.in/access-ether
- https://www.joinether.in/admissions-crm
- https://www.joinether.in/compare/compare-with-mail

## Product constraints
- Preserve the existing pnpm monorepo and working modules.
- Frontends remain: `apps/Xyra-tech` (Super Admin), `apps/school-management` (school leadership, administration, teachers, finance), and `apps/students-parents` (combined parent/student portal).
- No separate security login. Security/transport staff access must be permission-scoped within school staff accounts if required.
- Supabase/PostgreSQL is the system of record. Redis is cache/short-lived coordination only.
- All school data is tenant-scoped; enforce authorization on the backend and database/RLS layers.
- Central workflow engine and a unified My Work inbox must be shared by all modules.
- Preserve XyraTech branding and education-specific UX. Ether is a capability reference only.

## Feature catalogue and acceptance scope

### 1. Platform, school and campus administration
- Multi-school and multi-campus hierarchy; school profile, academic years, terms, grades, sections, houses and configurable calendars.
- School onboarding, activation/suspension, subscriptions/plans, feature entitlements, configuration and platform audit (Super Admin).
- Staff directory, role/permission assignment, department mapping, onboarding/offboarding and access lifecycle.
- Configurable forms, custom fields, imports/exports, document repository and data retention/export.

### 2. Admissions and enrolment CRM
- Enquiry capture from web forms, walk-ins, calls, referrals and manual entry.
- Lead pipeline with configurable stages, source, priority, owner/counsellor, next follow-up and complete interaction history.
- Duplicate detection, assignment rules, follow-up queues, reminders, visit/appointment scheduling and communication templates.
- Online application, document checklist/upload, application review, interview/assessment, offer/waitlist/reject decisions and admission fee collection.
- Convert accepted applicant into student/parent records without duplicate data entry.
- Re-enrolment/grade progression and withdrawal/disenrolment processes.
- Admission dashboards: source conversion, stage ageing, counsellor workload, pending follow-ups and enrolment forecasts.
- Optional later AI assistance: lead prioritisation, message drafting and call-quality summaries. AI must be opt-in, reviewable and not make admission decisions.

### 3. Student and family information
- 360-degree student profile: identity, contacts, guardians, address, medical/emergency information, documents, enrolment history, class placement and status.
- Multiple guardians and sibling relationships with carefully scoped access.
- Student ID, pickup authorisations/cards, emergency contacts and authorised collection records.
- Student lifecycle: admission, promotion, transfer, withdrawal, alumni/archive.
- Parent/student combined login with child switcher for guardians with multiple children.

### 4. Academics and teaching
- Academic calendar, class/section/subject allocation, curriculum/syllabus coverage and lesson planning.
- Timetable creation, conflict detection, auto-generation support, HOD review and Principal publish approval.
- Teacher period-swap requests and substitute teacher allocation as linked but separately approved processes.
- Daily attendance, late/early departure, absence notes, correction requests and attendance summaries.
- Homework/assignments, notes, resources, class updates, images/videos and submission tracking.
- Examination planning, schedules, marks entry, moderation, approval, gradebooks, report cards and result publication.
- Student progress, learning outcomes, behaviour/routines, achievements and co-curricular participation.
- Teacher class diary and academic activity records.

### 5. Fees and finance
- Fee heads, grade-wise fee structures, academic-year plans, instalments, due dates, sibling concessions, scholarships and waivers.
- Online payment gateway integration for UPI, cards, netbanking and supported bank methods; do not store card/bank credentials.
- Offline cash/cheque/bank-transfer collection with receipt generation and cashier reconciliation.
- Part-payments, outstanding balances, late-fee rules, reminders, payment allocation and downloadable statements.
- Refunds, deposits, ad-hoc charges and concessions through approval workflows.
- Payment webhook verification, idempotency, reconciliation, failed-payment handling and immutable financial audit.
- Finance reports: collection, dues ageing, concessions, refunds, daily cashbook and reconciliation.
- Payment provider, fees and compliance must be configured per school; no real payment processing until credentials and sandbox tests are supplied.

### 6. Parent-school communication and service requests
- Targeted announcements/circulars/events by school, campus, class, section, group or individual.
- One-to-one and group messaging with role controls, moderation/reporting and archived history.
- Push, in-app, email, SMS and WhatsApp adapters behind a channel abstraction; respect consent, templates and provider policies.
- Delivery/read status where supported; retry and failure visibility.
- Parent self-service: absent notes, document requests, appointments, consent/declarations, service opt-in/out, choices/forms and request tracking.
- Parent-teacher meeting scheduling and appointment booking.
- Emergency announcements and acknowledgement tracking.
- Communication templates, scheduling, translations and delivery preferences.

### 7. Attendance, transport and student safety
- Student/staff attendance methods with configurable manual, QR/RFID/device integrations; device integration is optional and must not be simulated.
- Bus routes, stops, vehicles, drivers/attendants, student route allocation, capacity and transport fees.
- Trip manifests, pickup/drop-off status, delay/route-change alerts and authorised handover.
- Live GPS bus tracking only after a real GPS/device provider is connected; clearly show stale/unavailable location.
- Visitor records, pickup permissions, incident/accident reports and emergency contact procedures.
- Security staff do not receive a separate login category; grant limited permissions to designated staff roles.

### 8. Food services and optional campus services
- Meal plans/menus, dietary/allergy flags, opt-in/out, meal counts and billing.
- Optional canteen/transport/activity/service charges and service usage records.
- Keep sensitive allergy/medical details restricted to staff who need them.

### 9. HR, payroll and staff operations
- Staff attendance, leave balances, leave requests and approval chains.
- Recruitment/staff records, contracts, qualifications, documents and onboarding checklists.
- Substitute scheduling and workload visibility.
- Payroll components, deductions, payslips, payroll run approvals and finance integration.
- Staff performance/appraisal and professional development can be later phases.

### 10. Library, inventory and facilities
- Library catalogue, copies, issue/return, renewals, reservations, overdue fines and student/staff circulation.
- Inventory items, suppliers, purchase requests/orders, stock movement, asset assignment and disposal.
- Maintenance requests, facilities/room allocation and issue tracking.
- Procurement and vendor payments must use approval workflows.

### 11. Dashboards, reporting and analytics
- Role-based dashboards for Super Admin, Principal, administration, HOD, teacher, finance and parent/student.
- Metrics: enrolment funnel, attendance, academic progress, fee collection/dues, transport, staff leave and workflow ageing.
- Filterable reports, exports, scheduled reports and audit-friendly source definitions.
- Avoid exposing individual student/parent data in aggregate dashboards without permission.

### 12. Shared workflow, notifications and audit foundation
- Configurable, versioned workflow definitions with sequential/parallel/conditional steps, role/department/user approvers, delegation, deadlines, reminders, escalation, reassignment, withdrawal and return-for-correction.
- Required reasons for rejection/return; immutable action history; duplicate-action/idempotency protection.
- Unified My Work: assigned tasks, approvals, submitted requests, returned items, delegated work, completed history and notifications.
- Transactional outbox for reliable notifications and integrations.
- Central audit events for sensitive reads/writes, approvals, financial actions, role changes and data exports.

### 13. Integrations and platform quality
- Integration registry and per-school configuration for payment, SMS, WhatsApp, email, push, GPS, biometric/QR devices and accounting tools.
- Webhook signature validation, retries, idempotency, secrets management and integration health monitoring.
- Responsive/mobile-first experience, low-bandwidth support, accessibility, localisation and timezone/currency configuration.
- Backups, restore drills, observability, error reporting, rate limiting, security testing and tenant-isolation tests.

## Delivery sequence (do not attempt a single big-bang release)
1. Foundation: reconcile school authentication with persistent Supabase records; tenant/RLS review; remove operational in-memory persistence; migration and backup strategy.
2. Shared workflow engine, audit, notification outbox and unified My Work.
3. Pilot migration: staff leave and attendance correction; preserve existing APIs during migration.
4. Student/family data and parent service request centre.
5. Admissions CRM and applicant-to-student conversion.
6. Fees and payment reconciliation (sandbox first).
7. Academic delivery: timetable, attendance, homework, exams, gradebook and report cards.
8. Communication hub and parent mobile experience.
9. Transport, pickup safety, food services and optional services.
10. HR/payroll, library, inventory and facilities.
11. Dashboards, reporting, integrations and optional AI assistance.
12. Production hardening: load/security/tenant-isolation tests, restore drills and deployment runbooks.

## Definition of done for every module
- Database migrations and RLS/tenant tests exist.
- API validation, authentication and authorization are enforced server-side.
- UI is connected to real persisted data (no fake success or placeholder-only controls).
- Loading, empty, error, permission-denied and success states are implemented.
- Audit and workflow hooks are included where relevant.
- Unit/integration tests cover normal, invalid, duplicate and cross-tenant access.
- Existing modules and user journeys remain functional.
- Documentation and environment-variable examples are updated; no secrets are committed.

## Important scope notes
The Ether marketing pages explicitly label some items as coming soon or roadmap (for example, certain admissions lead automation, ad-hoc fee/refund capabilities and AI features). XyraTech should implement the underlying business capability only where it is valuable and technically supportable, not claim parity based solely on marketing copy. Hardware-dependent and third-party capabilities require real providers/devices and cannot be truthfully marked complete without integration tests.
