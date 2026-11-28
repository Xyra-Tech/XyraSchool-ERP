# XyraTech School Management — Modular Architecture

This directory organizes all School Staff, Leadership, and Faculty interfaces into dedicated, self-contained domain modules.

## Modules Overview

| Module | Scope & Responsibilities | Key Pages & Workspaces |
| :--- | :--- | :--- |
| **`auth/`** | Unified Staff Authentication Gateway | `StaffLoginPage.tsx` (Single sign-in with role validation for Principal, HoD, Teacher, Assistant Teacher, Administrative Staff, Other Staff) |
| **`principal/`** | School Leadership & Executive Oversight | `PrincipalDashboardPage.tsx`, `PrincipalGovernancePages.tsx` (Approvals & Oversight) |
| **`hod/`** | Department Management & Academic Review | `HodDashboardPage.tsx`, `HodOverviewTeachersPage.tsx`, `HodMonitoringReportsPage.tsx`, `HodExamReviewPage.tsx`, `HodTimetableWorkspacePage.tsx` |
| **`teacher/`** | Complete Teaching, Classroom & Student Tools | `TeacherDashboardPage.tsx`, `MyClassesPage.tsx`, `MySubjectsPage.tsx`, `MyTimetablePage.tsx`, `AttendanceManagementPage.tsx`, `HomeworkAssignmentsPage.tsx`, `AssignmentEvaluationPage.tsx`, `ExaminationsMarksPage.tsx`, `StudentPerformancePage.tsx`, `ClassTeacherWorkspacePage.tsx`, `LessonPlanningPage.tsx`, `TeacherLeavePage.tsx`, `TeacherWorkloadPage.tsx`, `TeacherStudentsDirectoryPage.tsx`, `TeacherStudentProfilePage.tsx`, `TeacherAnnouncementsPage.tsx`, `TeacherEventsPage.tsx`, `TeacherResourcesPage.tsx`, `TeacherCommunicationPage.tsx`, `TeacherNotificationsPage.tsx`, `TeacherProfilePage.tsx` |
| **`admin/`** | Central Operations & Institutional Administration | `AdminDashboardPage.tsx`, `AdminAccountsPage.tsx`, `AdminStudentsPage.tsx`, `AdminStaffAndAcademicsPage.tsx`, `AdminFeesAndOpsPage.tsx`, `StaffRoleLandingPage.tsx` |
| **`hr-payroll/`** | Human Resources, Payroll & Correspondent Approvals | `AdminHrAndPayrollPage.tsx`, `MyPayslipsPage.tsx`, `ManagementPayrollPage.tsx` |
| **`timetable/`** | Centralized Timetable Management Engine | `CentralTimetablePage.tsx` (Period structures, auto-generation, conflict detection & publish) |
| **`operations/`** | Designation-Based Non-Teaching Staff Operations | `OtherStaffOperationsPage.tsx` (Librarian, Lab Assistant, Driver, Nurse, Security, Support) |
| **`settings/`** | User Preferences & Academic Support | `TeacherSettingsPage.tsx`, `TeacherSupportPage.tsx` |

All modules export their public pages and components via `index.ts` barrel files.
