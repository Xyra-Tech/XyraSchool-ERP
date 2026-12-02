# XyraTech School ERP (`xyra-school-erp`)

Enterprise School ERP monorepo organized with `pnpm` workspaces across applications, shared packages, and technical documentation.

## Repository Structure

```text
xyra-school-erp/
├── apps/
│   ├── school-management/   # School Staff Portal (/staff/login, Principal & Teacher Portal — Vite :3001)
│   ├── students-parents/    # Parent & Student Portal (/portal/login, /portal/parent/*, /portal/student/* — Vite :3002)
│   └── backend/             # Express + Zod API server enforcing RBAC & isolation (:4100) + Vitest suite
├── packages/
│   ├── shared-types/        # Shared domain TypeScript interfaces (@xyratech/shared-types)
│   ├── shared-utils/        # Central student/academic dataset & grading helpers (@xyratech/shared-utils)
│   ├── shared-ui/           # XyraTech MUI theme, primitives & CentralStudentProfile (@xyratech/shared-ui)
│   └── api-client/          # Typed Axios clients with RBAC-mirrored offline fallbacks (@xyratech/api-client)
└── docs/                    # Architecture, authentication, permissions, and data contracts
```

## Quick Commands

```bash
pnpm install
pnpm test          # Runs backend Vitest security & workflow tests
pnpm build         # Type-checks all workspaces and builds both Vite apps
pnpm dev:backend   # Starts Express API on http://localhost:4100
pnpm dev:school    # Starts School Management (Principal & Teacher) on http://localhost:3001/staff/login
pnpm dev:portal    # Starts Parent & Student Portal on http://localhost:3002/portal/login
```

## Demo Accounts (Illustrative Development Credentials)

- **School Staff (`/staff/login`)**
  - Principal: `principal@xyraschool.edu` / `Principal@2026`
  - Class Teacher (Grade 8A): `priya.sharma@xyraschool.edu` / `Teacher@2026`
  - Head of Department (Science): `vikram.joshi@xyraschool.edu` / `Teacher@2026`
  - Assistant Teacher (English): `ananya.sen@xyraschool.edu` / `Teacher@2026`
  - Suspended Account Test: `suresh.menon@xyraschool.edu` / `Teacher@2026`
- **Parent & Student (`/portal/login`)**
  - Parent: `parent@xyraschool.edu` (or `9845032110` / `lakshmi.kumar`) / `Parent@2026`
  - Student: `STU2026001` (or `aarav.kumar@student.xyraschool.edu`) / `Student@2026`

The backend loads these login accounts only; all sample school records (students, attendance,
exams, timetable, payroll, events, announcements) are empty. Run with `SEED_DEMO_DATA=true` to
restore the demo dataset for local walkthroughs.
