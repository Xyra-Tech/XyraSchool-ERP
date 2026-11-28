# XyraTech School ERP — Monorepo Architecture & Modular Directory Guide

## 1. Monorepo Structure

```
XyraSchool-ERP/
├── apps/
│   ├── backend/               # Express + Zod + RBAC API Server (Port 4100)
│   │   └── src/
│   │       ├── modules/       # Domain-scoped Express routers
│   │       │   ├── admin/     # Central Administration & Governance
│   │       │   ├── hod/       # Head of Department Operations
│   │       │   ├── payroll/   # HR, Compensation & Management Payroll
│   │       │   ├── staff/     # Teacher & Faculty Core Workspaces
│   │       │   └── timetable/ # Centralized Timetable Management System
│   │       ├── app.ts         # Central In-Memory Store & App Bootstrap
│   │       └── index.ts       # HTTP Server Entry Point
│   │
│   ├── school-management/     # React 18 + MUI Staff & Faculty Portal (Port 3002)
│   │   └── src/
│   │       ├── app/           # App Providers & Central StaffRouter
│   │       ├── layouts/       # TeacherShell & Layout wrappers
│   │       ├── modules/       # Clean, Domain-Scoped Workspaces
│   │       │   ├── admin/     # Accounts, Admissions, Fees, Academics, Operations
│   │       │   ├── auth/      # Unified Staff Login (Role-enforced Gateway)
│   │       │   ├── hod/       # HoD Dashboard, Teachers, Students, Timetable Review
│   │       │   ├── hr-payroll/# HR, Payslips, Management Correspondent Approval
│   │       │   ├── operations/# Other Staff (Librarian, Driver, Nurse, Security)
│   │       │   ├── principal/ # Leadership Dashboard & Sensitive Approvals
│   │       │   ├── settings/  # System Preferences & Support
│   │       │   ├── teacher/   # Classes, Subjects, Attendance, Homework, Marks, Timetable
│   │       │   └── timetable/ # Central Timetable Management System
│   │       └── shared/        # Shared Hooks, Styles & Primitives
│   │
│   └── students-parents/      # React 18 + MUI Parent & Student Portal (Port 3003)
│       └── src/
│           ├── app/           # Portal Provider & Router
│           ├── dashboards/    # Student & Parent Dashboards
│           ├── layouts/       # PortalShell
│           └── modules/       # Attendance, Fees, Marks, Timetable, Homework, etc.
│
├── packages/
│   ├── shared-types/          # Domain Types (Portal & Staff)
│   │   └── src/
│   │       ├── modules/       # Modular exports for portal and staff types
│   │       ├── portal.ts
│   │       └── staff.ts
│   │
│   ├── shared-utils/          # Core Business Engines & Initial Datasets
│   │   └── src/
│   │       ├── modules/       # Modular exports (admin, hod, payroll, portal, staff, timetable)
│   │       ├── adminEngine.ts
│   │       ├── hodEngine.ts
│   │       ├── payrollEngine.ts
│   │       ├── portalDataset.ts
│   │       ├── staffDataset.ts
│   │       └── timetableEngine.ts
│   │
│   ├── shared-ui/             # Reusable Design System & Components
│   └── api-client/            # Axios API Client with Offline Fallback
│
└── docs/                      # Master Architecture & Technical Specifications
```

## 2. Monorepo Verification & Quality Assurance

- **Typecheck**: `pnpm typecheck` (zero TypeScript errors)
- **Automated Tests**: `pnpm test` (25/25 Vitest tests pass)
- **Production Builds**: `pnpm build` (All Vite bundles compile cleanly)
