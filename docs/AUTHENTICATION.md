# Authentication Architecture

## Two Unified Gateways — Zero Pre-Login Role Selection
1. **School Staff Login (`/staff/login`)**:
   - Shared across Principals and all Teacher designations (`CLASS_TEACHER`, `SUBJECT_TEACHER`, `ASSISTANT_TEACHER`, `SENIOR_TEACHER`, `HEAD_OF_DEPARTMENT`).
   - Supports username, email, mobile number, or Employee ID + password, Remember Me (`localStorage` vs `sessionStorage`), 3-step Forgot Password / OTP verification / Password Reset, account status validation (`SUSPENDED` blocked with HTTP `403`), logout token revocation, and session expiry monitoring.
   - Server determines the authenticated `role` (`PRINCIPAL` or `TEACHER`) and redirects accordingly.
2. **Parent & Student Portal Login (`/portal/login`)**:
   - Shared across Parents (`PARENT`) and Students (`STUDENT`) with automatic role routing to `/portal/parent/dashboard` or `/portal/student/dashboard`.

*Super Admin authentication is excluded from this workspace scope.*
