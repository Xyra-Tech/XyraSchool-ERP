# Role-Based Access Control (RBAC) & Isolation Matrix

All authorization rules are enforced in `apps/backend` Express middleware (`requireStaffAuth`, `requireStaffRole`, `requirePermission`, `isClassAllowedForStaff`, `resolveAuthorizedStudent`) and mirrored in offline client fallbacks.

| Role | Class Scope | Attendance | Assignments | Marks Entry | Announcements | Parent Messages | Student Profile |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `PRINCIPAL` | School-wide | Approve corrections | View all | Approve & publish submitted marks | Publish | Permitted | Read academic & guardian contacts |
| `CLASS_TEACHER` | Assigned sections (`8-A`, `8-B`) | Mark & request corrections | Create & evaluate | Draft & submit for approval | View (unless granted) | Send + view guardian phone | Academic/exams/homework + contact |
| `HEAD_OF_DEPARTMENT` | Department classes (`8-A`, `8-B`, `5-B`) | Mark & request corrections | Create & evaluate | Draft & submit for approval | Publish | Send (phones masked if not class teacher) | Academic/exams/homework (contact masked) |
| `ASSISTANT_TEACHER` | Assigned section (`8-A`) | Read-only (`403` on submit) | Evaluate only (`403` on create) | Read-only (`403` on save/submit) | View (`403` on publish) | Blocked (`403`) | Basic academic/homework only |
