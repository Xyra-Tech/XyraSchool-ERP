# XyraTech Backend — Modular Domain Routes

The backend API server organizes Express routers and role-based access control (RBAC) into modular domain directories under `src/modules/`.

## Modules Overview

| Module | Route File | Mount Path | Responsibilities |
| :--- | :--- | :--- | :--- |
| **`staff/`** | `staffRoutes.ts` | `/api/v1/staff` | Unified staff authentication, teacher workspace, attendance, marks, homework, communications |
| **`hod/`** | `hodRoutes.ts` | `/api/v1/staff/hod` | Department oversight, teacher monitoring, exam marks review, leave approvals, department audits |
| **`admin/`** | `adminRoutes.ts` | `/api/v1/staff/admin` | Central operations, account creation, student admissions, fee ledgers, designation logs, certificates |
| **`payroll/`** | `payrollRoutes.ts` | `/api/v1/staff/payroll` | HR recruitment, salary structures, monthly payroll runs, Management/Correspondent approvals, payslips |
| **`timetable/`** | `timetableRoutes.ts` | `/api/v1/staff/timetable` | Central timetable versioning, auto-generation, conflict checking, period swap requests, substitute allocation |

All modules are re-exported through clean barrel `index.ts` files.
