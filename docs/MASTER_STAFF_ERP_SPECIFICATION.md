# XyraTech School ERP — Master Staff Management Specification (Frozen Baseline)

> **Status:** Approved Architectural Baseline  
> **Scope:** Unified Authentication, RBAC Engine, Principal, HOD, Teacher, Administrative Staff, HR & Payroll, Management Final Approval, and Other Staff Designation Portals.  
> **Combined Parent & Student Portal** remains isolated on its own dedicated portal (`apps/students-parents`).

---

## 1. Unified Authentication & Role Architecture

Single School Staff Login (`/staff/login`) enforces explicit credential + status + selected-role verification (`username / email / mobile / employeeId` + `password` + `Role *`):

| Login Role | Portal Entry Route | Authority Scope |
| :--- | :--- | :--- |
| **`PRINCIPAL`** | `/staff/principal/dashboard` | Highest school-wide authority: leadership, supervision, governance approvals, intermediate payroll verification, plus optional Teaching & max-1-class/AY Class Teacher Workspace inside the Principal account. |
| **`MANAGEMENT`** | `/staff/management/payroll` | Restricted Correspondent / Trustee workspace for **Final Monthly Payroll Approval / Rejection** and Financial Year cost summaries; isolated from Admin operations and student academics. |
| **`HOD`** | `/staff/hod/dashboard` | Combines full Department Management (`/staff/hod/department/*` scoped to managed department) and full personal Teaching + Class Teacher responsibilities (`/staff/hod/teaching/*`). |
| **`TEACHER`** | `/staff/teacher/dashboard` | Daily classes, subjects, lesson planning, attendance, homework evaluation, marks entry, parent communication, and conditional Class Teacher Workspace (`/staff/teacher/class-teacher`, max 1/AY). |
| **`ADMINISTRATIVE_STAFF`** | `/staff/admin/dashboard` | School operations divided strictly by designation/permission flags (Office Admin, Admission Officer, Accountant/Finance Disbursement, HR Admin, Payroll Admin, System Admin). |
| **`OTHER_STAFF`** | `/staff/operations/dashboard` | Single login role driving designation-specific workspaces (`Librarian`, `Lab Assistant`, `Driver`, `Transport Attendant`, `School Nurse`, `Security Staff`, `Maintenance Staff`, `Canteen Staff`, `Exam Cell Coordinator`, `Hostel Warden`, etc.). |

---

## 2. Core RBAC & Security Controls

1. **Multi-School & Academic Year Isolation:** Staff requests validate `schoolId` (`SCH-XYRA-01` vs `SCH-NORTH-02`), returning `403 FORBIDDEN_SCHOOL_SCOPE` on cross-campus lookups. Expired/historical assignments (`Expired`, `Historical`) do not grant active class access.
2. **Designation-Separated Admin Permissions:** Administrative Staff receive least-privilege capability flags (`canManageAccounts`, `canManageAdmissions`, `canManageFees`, `canManageHr`, `canPreparePayroll`, `canProcessSalaryPayments`, `canManageAcademics`, `canManageOperations`). Missing flags fail closed with `403 FORBIDDEN_PERMISSION`.
3. **Governance Approval Queue:** Sensitive operations (creating `PRINCIPAL` accounts, `HOD` appointments, Academic Year activation, or fee concessions above ₹5,000) queue to the **Principal Approvals Hub** instead of bypassing supervision.
4. **Academic Assignment Rules:**
   - Staff members (including Principal, HOD, Teacher) can hold **at most 1 Class Teacher responsibility per academic year**; new assignments archive prior ones to `Historical`.
   - **Principal cannot be assigned as HOD** through the HOD role (`400 PRINCIPAL_CANNOT_BE_HOD`).
5. **Traceable Examination Marks Workflow:** Teachers submit marks (`Submitted for Approval`) -> HODs inspect within department and either pass forward or return (`Returned for Correction` with reason, never silently overwriting marks) -> Teachers revise & resubmit (`Resubmitted`) -> Principal authorizes publication (`Results Published`).

---

## 3. 4-Stage Monthly Payroll & Confidentiality Engine

**Workflow Sequence:**
1. **HR / Payroll Administrator (`canPreparePayroll`):** Manages employee compensation structures, computes monthly batches, adjusts draft allowances/deductions, and submits to Principal (`Submitted for Principal Review`).
2. **Principal (`PRINCIPAL`):** Verifies monthly attendance/allowances and either forwards (`Reviewed by Principal`) or returns (`Rejected / Returned`).
3. **Management / Correspondent (`MANAGEMENT`):** Holds exclusive **Final Approval Authority** (`Approved for Payment`) or rejects back to Payroll Admin with mandatory reason.
4. **Authorized Finance Personnel (`canProcessSalaryPayments`):** Disburses approved salaries cleanly (`Paid` + UTR generation). Disbursement before Management approval is blocked (`409 PAYROLL_NOT_APPROVED`).
5. **Staff Self-Service:** Every employee views only their own compensation & verified payslips (`/payroll/my-payslips`, strictly blocking other employees' salaries with `403 FORBIDDEN_CONFIDENTIAL_SALARY`).

---

## 4. Designation-Based Other Staff Architecture

- All non-teaching support staff share `role: 'OTHER_STAFF'` under `/staff/operations/*` with unified **Dashboard**, **Assigned Duties**, **Attendance**, **Duty Schedule**, **Leave Management**, **Work Reports**, **Notifications**, **My Payslips**, and **My Profile**, plus dynamic **Designation Workspaces** (`Librarian`, `Lab Assistant`, `Driver`, `Transport Attendant`, `School Nurse`, `Security Staff`, `Maintenance Staff`, `Canteen Staff`, `Exam Cell Coordinator`, extensible custom designations).
- Duty-scoped student lookups (`School Nurse`, `Security Staff`, `Librarian`, `Transport Attendant`) expose only emergency contacts, class labels, and transport/medical flags — never academic marks or fee records.

---

## 5. Centralized Timetable Management System (Timetable Module v1.0)

- **Central Operation (`Administrative Staff + Principal`):** `/staff/admin/timetable` and `/staff/principal/timetable` support Academic Year selection, Working Days/Saturday schedule/Breaks/Assembly configuration, Subject & Lab/Double-Period weekly allocations, Constraint-Aware Auto-Generation (including impossible-constraint detection), Manual Drag-and-Drop editing, Period Locking, and Regenerating Unlocked Slots.
- **Mandatory HOD Review & Principal Publication:** Drafts move through `Draft -> Submitted for HOD Review -> HOD Reviewed / Returned for Correction -> Principal Approved & Published`. Previous published versions are preserved (`Archived`), and published schedules sync automatically to Teachers, HODs, Teaching Principal, and Student/Parent portals.
- **Controlled Period Swaps & Substitute Teachers:** Teachers request period swaps with instant conflict checking; Principal/Academic Admin/Department HODs review swaps and assign available qualified substitutes when faculty are absent.
- **Safeguards:** Direct edits to `Published` timetables are blocked without cloning a Draft or exercising **Principal Emergency Override**; all mutations trigger notifications and audit logging (`category: 'Timetable'`).

---

## 6. Auditability

All authentication events, account creations, password resets, student admissions/edits, disciplinary recommendations, HR employee updates, payroll modifications, timetable changes/swaps/substitutions, approvals, and marks returns are persisted in the school-scoped immutable audit log (`store.auditLogs`).
