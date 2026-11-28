# Central Data Model & Shared Entities

Both `@xyratech/backend` portals (`portal` and `staff`) share one in-memory `PortalStateStore` initialized from `createCentralStudentRegistry()`:

- **Students Registry (`students`)**: Core records (`STU2026001` Aarav Kumar, `STU2026014` Diya Kumar, `STU2026999` Kabir Mehta) alongside class rosters for `8-A`, `8-B`, `5-B`.
- **Class Attendance (`classAttendance` & `correctionRequests`)**: Prevents duplicate marking per `(classSectionId, date)` with HTTP `409 DUPLICATE_ATTENDANCE`, syncing updates into individual `student.attendance` logs on initial submission and Principal-approved corrections.
- **Assignments (`teacherAssignments` & `teacherSubmissions`)**: Publishing a teacher assignment automatically materializes pending student homework rows across the central class roster; grading syncs `gradeFeedback` back to student views.
- **Examinations (`teacherExams`)**: Validates bounds (`0..theoryMax/practicalMax/internalMax`) and full-roster completeness prior to transitioning into `'Submitted for Approval'`; requires Principal approval to transition to `'Results Published'`.
