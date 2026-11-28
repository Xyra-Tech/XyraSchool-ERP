# XyraTech School ERP — System Architecture

## Monorepo Layout (`pnpm` Workspaces)
- **`apps/school-management` (`:3001`)**: School Staff & Faculty application serving unified `/staff/login`, `/staff/principal/dashboard`, and `/staff/teacher/*`.
- **`apps/students-parents` (`:3002`)**: Isolated Parent & Student Portal application serving unified `/portal/login`, `/portal/parent/*`, and `/portal/student/*`.
- **`apps/backend` (`:4100`)**: Express + Zod REST API (`/api/v1/portal/*` and `/api/v1/staff/*`) operating on a single shared central store.
- **`packages/shared-types`**: Common TypeScript domain contracts (`@xyratech/shared-types`).
- **`packages/shared-utils`**: Central student/class/attendance/exam/assignment development dataset & grading rules (`@xyratech/shared-utils`).
- **`packages/shared-ui`**: Shared XyraTech MUI theme tokens, data tables, status badges, and `CentralStudentProfile` (`@xyratech/shared-ui`).
- **`packages/api-client`**: Typed Axios clients with RBAC-mirrored offline development fallbacks (`@xyratech/api-client`).

## Central Student Profile Architecture
All roles (`PARENT`, `STUDENT`, `TEACHER`) view the same central `CentralStudentProfile` UI backed by server-side projections (`projectDashboardBundle` for Parent/Student and `projectStudentProfileForTeacher` for Teachers). Fees, medical confidential notes, disciplinary notes, and restricted parent phone numbers are omitted at the API boundary according to the caller's role.
