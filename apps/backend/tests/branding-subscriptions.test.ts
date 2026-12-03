import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { createPortalApp } from '../src/app';
import { createPlatformApp } from '../src/modules/platform/app';
import { ownerQuery } from '../src/modules/platform/db';
import { hashPassword, randomToken, sha256 } from '../src/modules/platform/security';
import { resolveSchoolEntitlements } from '../src/services/entitlementService';

describe('School Branding, Subscription Entitlements & Billing', () => {
  const app = createPortalApp();
  const platformApp = createPlatformApp();

  it('isolates school branding, enforces plan & override entitlements on APIs, and handles subscription lifecycle', async () => {
    // Create temporary platform admin session for Super Admin API calls
    const adminRes = await ownerQuery<{ id: string }>(
      `select id::text from platform_admins where is_active = true limit 1`
    );
    const adminId = adminRes.rows[0].id;
    const platToken = randomToken();
    await ownerQuery(
      `insert into platform_sessions (admin_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')`,
      [adminId, sha256(platToken)]
    );

    const codeA = `GV-${Date.now()}`;
    const emailA = `admin.${Date.now()}@greenvalley.edu`;
    const pw = 'SchoolAdmin@2026';

    const schoolRes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, display_name, primary_color, secondary_color, tagline,
         status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, 'Green Valley Matriculation Higher Secondary School', 'Green Valley MHSS', '#15803d', '#052e16', 'Grow with Wisdom',
               'ACTIVE', $2, '9876500001', '12 Park Rd', 'Chennai', 'TN', '600001',
               'Dr. Kavitha', $2, 'Admin GV', $2, '2026-2027', 'STARTER', $3)
       returning id::text`,
      [codeA, emailA, adminId]
    );
    const schoolId = schoolRes.rows[0].id;

    await ownerQuery(
      `insert into subscriptions (school_id, plan_code, status, payment_status) values ($1, 'STARTER', 'ACTIVE', 'PAID')`,
      [schoolId]
    );
    await ownerQuery(
      `insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin, role)
       values ($1, $2, 'Green Valley Admin', $3, 'ACTIVE', true, 'ADMINISTRATIVE_STAFF')`,
      [schoolId, emailA, hashPassword(pw)]
    );

    try {
      // 1. Staff login resolves Green Valley's own branding + STARTER plan entitlements
      const loginRes = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ identifier: emailA, password: pw });
      expect(loginRes.status).toBe(200);
      const staffToken = loginRes.body.data.token as string;

      const ctxRes = await request(app)
        .get('/api/v1/staff/school-context')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(ctxRes.status).toBe(200);
      expect(ctxRes.body.data.branding.displayName).toBe('Green Valley MHSS');
      expect(ctxRes.body.data.branding.primaryColor).toBe('#15803d');
      expect(ctxRes.body.data.branding.platformAttribution).toContain('XyraTech');
      expect(ctxRes.body.data.featureMap['finance.fees']).toBe(true);
      expect(ctxRes.body.data.featureMap['library.manage']).toBe(false);

      // 2. STARTER plan blocks library API on backend (403 FEATURE_DISABLED)
      const blockedLib = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(blockedLib.status).toBe(403);
      expect(blockedLib.body.code).toBe('FEATURE_DISABLED');

      // 3. Super Admin grants individual override for library.manage -> immediately unlocked!
      const ovrRes = await request(platformApp)
        .put(`/api/v1/platform/schools/${schoolId}/overrides`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ featureKey: 'library.manage', enabled: true, reason: 'Pilot library access' });
      expect(ovrRes.status).toBe(200);
      expect(ovrRes.body.data.featureMap['library.manage']).toBe(true);

      const allowedLib = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(allowedLib.status).toBe(200);

      // 4. Super Admin suspends subscription -> modules locked, data preserved, warning shown
      const suspRes = await request(platformApp)
        .patch(`/api/v1/platform/schools/${schoolId}/subscription`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ status: 'SUSPENDED', paymentStatus: 'OVERDUE' });
      expect(suspRes.status).toBe(200);
      expect(suspRes.body.data.warning).toBeTruthy();

      const lockedLib = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(lockedLib.status).toBe(403);

      // 5. Issue invoice & record payment -> reactivates subscription
      const invRes = await request(platformApp)
        .post(`/api/v1/platform/schools/${schoolId}/invoices`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ planCode: 'STARTER', amount: 4999, discountAmount: 500, dueDate: '2026-12-31' });
      expect(invRes.status).toBe(201);

      const payRes = await request(platformApp)
        .post(`/api/v1/platform/schools/${schoolId}/payments`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({
          invoiceId: invRes.body.data.id,
          amount: 4499,
          provider: 'RAZORPAY',
          idempotencyKey: `sub-pay-${Date.now()}`,
        });
      expect(payRes.status).toBe(201);

      const reactivatedCtx = await request(app)
        .get('/api/v1/staff/school-context')
        .set('Authorization', `Bearer ${staffToken}`);
      expect(reactivatedCtx.body.data.subscription.status).toBe('ACTIVE');
    } finally {
      await ownerQuery(`delete from platform_sessions where token_hash = $1`, [sha256(platToken)]);
      await ownerQuery(`delete from school_sessions where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from schools where id = $1`, [schoolId]);
    }
  });

  it('enforces fail-closed entitlements, role-based restrictions, trust/group hierarchy, overdue read-only mode, and Tamil dictionary integrity', async () => {
    // 1. Fail-closed missing school check
    const missingSchool = await resolveSchoolEntitlements('NON-EXISTENT-SCHOOL-99999', 'TEACHER', {
      allowFixtureFallback: false,
    });
    expect(missingSchool.ok).toBe(false);
    if (!missingSchool.ok) {
      expect(missingSchool.code).toBe('SCHOOL_NOT_FOUND');
    }

    const adminRes = await ownerQuery<{ id: string }>(
      `select id::text from platform_admins where is_active = true limit 1`
    );
    const adminId = adminRes.rows[0].id;
    const platToken = randomToken();
    await ownerQuery(
      `insert into platform_sessions (admin_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')`,
      [adminId, sha256(platToken)]
    );

    const ts = Date.now();
    const code = `TR-${ts}`;
    const emailPrincipal = `principal.${ts}@trustschool.edu`;
    const emailTeacher = `teacher.${ts}@trustschool.edu`;
    const emailAdmin = `admin.${ts}@trustschool.edu`;
    const pw = 'RoleCheck@2026';

    const schoolRes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, display_name, status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, 'Sri Vidya Trust School', 'Sri Vidya School', 'ACTIVE', $2, '9876500099', '10 Main', 'Madurai', 'TN', '625001',
               'Dr. Sundar', $2, 'Office', $2, '2026-2027', 'STANDARD', $3)
       returning id::text`,
      [code, emailPrincipal, adminId]
    );
    const schoolId = schoolRes.rows[0].id;
    let groupId: string | null = null;

    await ownerQuery(
      `insert into subscriptions (school_id, plan_code, status, payment_status, grace_period_days, read_only_in_overdue)
       values ($1, 'STANDARD', 'ACTIVE', 'PAID', 7, true)`,
      [schoolId]
    );
    await ownerQuery(
      `insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin, role)
       values
         ($1, $2, 'Dr. Sundar', $5, 'ACTIVE', false, 'PRINCIPAL'),
         ($1, $3, 'Kavya Teacher', $5, 'ACTIVE', false, 'TEACHER'),
         ($1, $4, 'Rajan Admin', $5, 'ACTIVE', true, 'ADMINISTRATIVE_STAFF')`,
      [schoolId, emailPrincipal, emailTeacher, emailAdmin, hashPassword(pw)]
    );

    try {
      const loginPrn = await request(app).post('/api/v1/staff/auth/login').send({ identifier: emailPrincipal, password: pw });
      const loginTch = await request(app).post('/api/v1/staff/auth/login').send({ identifier: emailTeacher, password: pw });
      const loginAdm = await request(app).post('/api/v1/staff/auth/login').send({ identifier: emailAdmin, password: pw });
      expect(loginPrn.status).toBe(200);
      expect(loginTch.status).toBe(200);
      expect(loginAdm.status).toBe(200);

      const prnToken = loginPrn.body.data.token as string;
      const tchToken = loginTch.body.data.token as string;
      const admToken = loginAdm.body.data.token as string;

      // 2. Role restriction: Disable students.manage for TEACHER while PRINCIPAL still retains access
      const roleRestrRes = await request(platformApp)
        .put(`/api/v1/platform/schools/${schoolId}/role-restrictions`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ featureKey: 'students.manage', roles: ['TEACHER'], enabled: false, reason: 'Teachers view only homeroom' });
      expect(roleRestrRes.status).toBe(200);

      const tchDenied = await request(app)
        .get('/api/v1/staff/students/360/STU2026001')
        .set('Authorization', `Bearer ${tchToken}`);
      expect(tchDenied.status).toBe(403);
      expect(tchDenied.body.code).toBe('ROLE_FEATURE_DISABLED');

      const prnAllowed = await request(app)
        .get('/api/v1/staff/school-context')
        .set('Authorization', `Bearer ${prnToken}`);
      expect(prnAllowed.status).toBe(200);
      expect(prnAllowed.body.data.featureMap['students.manage']).toBe(true);

      // 3. Create School Group / Trust, enroll school, disable library.manage at group level -> school denied
      const grpRes = await request(platformApp)
        .post('/api/v1/platform/groups')
        .set('Authorization', `Bearer ${platToken}`)
        .send({ name: 'Madurai Education Trust', code: `MET-${ts}`, sharedPlanCode: 'STANDARD', schoolIds: [schoolId] });
      expect(grpRes.status).toBe(201);
      groupId = grpRes.body.data.id as string;

      const grpFeatRes = await request(platformApp)
        .put(`/api/v1/platform/groups/${groupId}/features`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ featureKey: 'library.manage', enabled: false, reason: 'Trust policy disables central library' });
      expect(grpFeatRes.status).toBe(200);

      // Role restriction cannot bypass group denial even if set enabled=true for TEACHER
      await request(platformApp)
        .put(`/api/v1/platform/schools/${schoolId}/role-restrictions`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ featureKey: 'library.manage', roles: ['TEACHER'], enabled: true, reason: 'Test bypass attempt' });

      const libDeniedByGroup = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${tchToken}`);
      expect(libDeniedByGroup.status).toBe(403);
      expect(libDeniedByGroup.body.code).toBe('FEATURE_DISABLED');

      // 4. Overdue billing + readOnlyInOverdue allows GET but blocks mutating POST with SUBSCRIPTION_READ_ONLY
      const overdueRes = await request(platformApp)
        .patch(`/api/v1/platform/schools/${schoolId}/subscription`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ status: 'OVERDUE', paymentStatus: 'OVERDUE', readOnlyInOverdue: true });
      expect(overdueRes.status).toBe(200);

      const blockedMutation = await request(app)
        .post('/api/v1/staff/students/quick-add')
        .set('Authorization', `Bearer ${admToken}`)
        .send({ studentName: 'Overdue Child', classSectionId: '8-A', guardianPhone: '9876501122' });
      expect(blockedMutation.status).toBe(403);
      expect(blockedMutation.body.code).toBe('SUBSCRIPTION_READ_ONLY');

      // 5. Bilingual language preference API persistence
      const langRes = await request(app)
        .patch('/api/v1/staff/account/language')
        .set('Authorization', `Bearer ${admToken}`)
        .send({ language: 'ta' });
      expect(langRes.status).toBe(200);
      expect(langRes.body.data.preferredLanguage).toBe('ta');

      // 6. Verify i18n dictionary integrity and key Tamil translations
      const i18nSource = fs.readFileSync(
        path.resolve(__dirname, '../../../packages/shared-ui/src/i18n.tsx'),
        'utf8'
      );
      expect(i18nSource).toContain("'Dashboard': 'முகப்புப் பலகை'");
      expect(i18nSource).toContain("'Notifications': 'அறிவிப்புகள்'");
      expect(i18nSource).not.toContain('\uFFFD');
    } finally {
      if (groupId) {
        await ownerQuery(`delete from school_groups where id = $1`, [groupId]);
      }
      await ownerQuery(`delete from platform_sessions where token_hash = $1`, [sha256(platToken)]);
      await ownerQuery(`delete from school_sessions where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from schools where id = $1`, [schoolId]);
    }
  });

  it('supports Workday-inspired school modules, customizable workspaces, action restrictions, user overrides, workflow blocking & tenant isolation', async () => {
    const adminRes = await ownerQuery<{ id: string }>(
      `select id::text from platform_admins where is_active = true limit 1`
    );
    const adminId = adminRes.rows[0].id;
    const platToken = randomToken();
    await ownerQuery(
      `insert into platform_sessions (admin_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')`,
      [adminId, sha256(platToken)]
    );

    const ts = Date.now();
    const pw = 'WorkdaySec@2026!';
    const emailAdmA = `adminA.${ts}@wdschool.edu`;
    const emailTchA = `teacherA.${ts}@wdschool.edu`;
    const emailAdmB = `adminB.${ts}@otherwdschool.edu`;

    const schARes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, display_name, status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, 'Workday Alpha School', 'Workday Alpha', 'ACTIVE', $2, '9876501111', '1 Rd', 'Chennai', 'TN', '600001',
               'Principal A', $2, 'Admin A', $2, '2026-2027', 'STANDARD', $3)
       returning id::text`,
      [`WDA-${ts}`, emailAdmA, adminId]
    );
    const schoolA = schARes.rows[0].id;

    const schBRes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, display_name, status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, 'Workday Beta School', 'Workday Beta', 'ACTIVE', $2, '9876502222', '2 Rd', 'Coimbatore', 'TN', '641001',
               'Principal B', $2, 'Admin B', $2, '2026-2027', 'ENTERPRISE', $3)
       returning id::text`,
      [`WDB-${ts}`, emailAdmB, adminId]
    );
    const schoolB = schBRes.rows[0].id;

    await ownerQuery(
      `insert into subscriptions (school_id, plan_code, status, payment_status)
       values ($1, 'STANDARD', 'ACTIVE', 'PAID'), ($2, 'ENTERPRISE', 'ACTIVE', 'PAID')`,
      [schoolA, schoolB]
    );

    const usersInsert = await ownerQuery<{ id: string; email: string }>(
      `insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin, role)
       values
         ($1, $2, 'Admin Alpha', $5, 'ACTIVE', true, 'ADMINISTRATIVE_STAFF'),
         ($1, $3, 'Teacher Alpha', $5, 'ACTIVE', false, 'TEACHER'),
         ($4, $6, 'Admin Beta', $5, 'ACTIVE', true, 'ADMINISTRATIVE_STAFF')
       returning id::text, email::text`,
      [schoolA, emailAdmA, emailTchA, schoolB, hashPassword(pw), emailAdmB]
    );
    const teacherAId = usersInsert.rows.find((u) => u.email === emailTchA)!.id;

    try {
      const loginAdmA = await request(app).post('/api/v1/staff/auth/login').send({ identifier: emailAdmA, password: pw });
      const loginTchA = await request(app).post('/api/v1/staff/auth/login').send({ identifier: emailTchA, password: pw });
      const loginAdmB = await request(app).post('/api/v1/staff/auth/login').send({ identifier: emailAdmB, password: pw });
      expect(loginAdmA.status).toBe(200);
      expect(loginTchA.status).toBe(200);
      expect(loginAdmB.status).toBe(200);

      const tokAdmA = loginAdmA.body.data.token as string;
      const tokTchA = loginTchA.body.data.token as string;
      const tokAdmB = loginAdmB.body.data.token as string;

      // 1. Fetch Workday config bundle as School Admin A -> has all 17 categories & default workspaces
      const cfgRes = await request(app)
        .get('/api/v1/staff/admin/feature-config')
        .set('Authorization', `Bearer ${tokAdmA}`);
      expect(cfgRes.status).toBe(200);
      expect(cfgRes.body.data.categories.length).toBe(17);
      const workspaces = cfgRes.body.data.workspaces as Array<{ id: string; code: string; name: string }>;
      expect(workspaces.some((w) => w.code === 'TEACHER')).toBe(true);
      expect(workspaces.some((w) => w.code === 'FINANCE')).toBe(true);
      expect(workspaces.some((w) => w.code === 'HR')).toBe(true);

      // 2. Subscription plan boundary: STANDARD excludes inventory.manage -> School Admin CANNOT enable it (403 HIGHER_LEVEL_LOCKED)
      const tryPlanBypass = await request(app)
        .put('/api/v1/staff/admin/feature-config/modules')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({
          updates: [{ featureKey: 'inventory.manage', enabled: true }],
          reason: 'Attempt bypassing STANDARD plan',
        });
      expect(tryPlanBypass.status).toBe(403);
      expect(tryPlanBypass.body.code).toBe('HIGHER_LEVEL_LOCKED');

      // 3. School-level deactivation + immediate backend enforcement + record preservation + history audit
      await request(app)
        .post('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ isbn: `ISBN-WD-${ts}`, title: 'Workday Test Book', author: 'Author', category: 'General', totalCopies: 3 })
        .expect(201);

      const disableLib = await request(app)
        .put('/api/v1/staff/admin/feature-config/modules')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({
          updates: [{ featureKey: 'library.manage', enabled: false }],
          reason: 'Seasonal stock audit',
        });
      expect(disableLib.status).toBe(200);
      expect(disableLib.body.data.history[0]?.scope).toBe('SCHOOL_MODULE');

      // Immediate effect on active session without re-login -> 403 FEATURE_DISABLED
      const libWhileDisabled = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${tokAdmA}`);
      expect(libWhileDisabled.status).toBe(403);
      expect(libWhileDisabled.body.code).toBe('FEATURE_DISABLED');

      // Re-enable -> existing book record preserved cleanly!
      await request(app)
        .put('/api/v1/staff/admin/feature-config/modules')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ updates: [{ featureKey: 'library.manage', enabled: true }], reason: 'Audit complete' })
        .expect(200);

      const libRestored = await request(app)
        .get('/api/v1/staff/library/books')
        .set('Authorization', `Bearer ${tokAdmA}`);
      expect(libRestored.status).toBe(200);
      expect(libRestored.body.data.books.some((b: any) => b.isbn === `ISBN-WD-${ts}`)).toBe(true);

      // 4. Dependency blocking + workflow blocking: disable hr.manage -> hr.payroll & LEAVE_APPROVAL workflow blocked!
      await request(app)
        .put('/api/v1/staff/admin/feature-config/modules')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ updates: [{ featureKey: 'hr.manage', enabled: false }], reason: 'Pause HR' })
        .expect(200);

      const blockedDepPayroll = await request(app)
        .get('/api/v1/staff/admin/hr/payroll/workspace')
        .set('Authorization', `Bearer ${tokAdmA}`);
      expect(blockedDepPayroll.status).toBe(403);

      const blockedWf = await request(app)
        .post('/api/v1/staff/workflow/instances')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ workflowCode: 'LEAVE_APPROVAL', entityType: 'Leave', entityId: 'LV-1', title: 'Test Blocked Leave' });
      expect(blockedWf.status).toBe(403);
      expect(blockedWf.body.code).toBe('FEATURE_DISABLED');

      // Re-enable hr.manage cleanly
      await request(app)
        .put('/api/v1/staff/admin/feature-config/modules')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ updates: [{ featureKey: 'hr.manage', enabled: true }], reason: 'Resume HR' })
        .expect(200);

      // 5. Configurable Workspace: customize Teacher Workspace (disable homework.manage 'create' action, leave Principal unchanged), then Restore Default
      const teacherWs = workspaces.find((w) => w.code === 'TEACHER')!;
      const wsUpdate = await request(app)
        .put(`/api/v1/staff/admin/feature-config/workspaces/${teacherWs.id}`)
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({
          modules: [
            {
              featureKey: 'homework.manage',
              enabled: true,
              actions: { view: true, create: false, edit: true, approve: false, publish: false, export: false },
            },
          ],
          reason: 'Teachers view-only homework during exam week',
        });
      expect(wsUpdate.status).toBe(200);

      const blockedCreateHw = await request(app)
        .post('/api/v1/staff/teacher/assignments')
        .set('Authorization', `Bearer ${tokTchA}`)
        .send({ title: 'Blocked HW' });
      expect(blockedCreateHw.status).toBe(403);
      expect(blockedCreateHw.body.code).toBe('ACTION_NOT_PERMITTED');

      // Restore default Teacher Workspace -> create action unlocked again
      const wsReset = await request(app)
        .post(`/api/v1/staff/admin/feature-config/workspaces/${teacherWs.id}/reset`)
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ reason: 'Exam week ended' });
      expect(wsReset.status).toBe(200);

      const ctxTchAfterReset = await request(app)
        .get('/api/v1/staff/school-context')
        .set('Authorization', `Bearer ${tokTchA}`);
      expect(ctxTchAfterReset.body.data.actionMap['homework.manage'].create).toBe(true);

      // Create additional custom workspace template cleanly
      const customWsRes = await request(app)
        .post('/api/v1/staff/admin/feature-config/workspaces')
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({ name: 'Exam Coordinator Workspace', baseRole: 'TEACHER', cloneFromWorkspaceId: teacherWs.id });
      expect(customWsRes.status).toBe(201);
      expect(customWsRes.body.workspace.isSystem).toBe(false);

      // 6. User-specific restriction & tenant isolation:
      // Disable attendance.manage specifically for teacherA -> teacherA blocked while school still has attendance enabled!
      await request(app)
        .put(`/api/v1/staff/admin/feature-config/users/${teacherAId}`)
        .set('Authorization', `Bearer ${tokAdmA}`)
        .send({
          overrides: [{ featureKey: 'attendance.manage', enabled: false }],
          reason: 'Substitute reassignment',
        })
        .expect(200);

      const tchAttBlocked = await request(app)
        .get('/api/v1/staff/teacher/attendance')
        .set('Authorization', `Bearer ${tokTchA}`);
      expect(tchAttBlocked.status).toBe(403);
      expect(tchAttBlocked.body.code).toBe('ROLE_FEATURE_DISABLED');

      // Tenant isolation: Admin B cannot modify or access School A workspaces or users!
      const crossTenantWs = await request(app)
        .put(`/api/v1/staff/admin/feature-config/workspaces/${teacherWs.id}`)
        .set('Authorization', `Bearer ${tokAdmB}`)
        .send({ modules: [{ featureKey: 'library.manage', enabled: false, actions: { view: false } }] });
      expect(crossTenantWs.status).toBe(404);
    } finally {
      await ownerQuery(`delete from platform_sessions where token_hash = $1`, [sha256(platToken)]);
      await ownerQuery(`delete from school_sessions where school_id in ($1, $2)`, [schoolA, schoolB]);
      await ownerQuery(`delete from library_books where school_id in ($1, $2)`, [schoolA, schoolB]);
      await ownerQuery(`delete from schools where id in ($1, $2)`, [schoolA, schoolB]);
    }
  }, 15_000);

  it('resumes suspended subscriptions on school activation, unlocks Super Admin overrides via Workday toggle, and grants DB teachers default permissions', async () => {
    const adminRes = await ownerQuery<{ id: string }>(
      `select id::text from platform_admins where is_active = true limit 1`
    );
    const adminId = adminRes.rows[0].id;
    const platToken = randomToken();
    await ownerQuery(
      `insert into platform_sessions (admin_id, token_hash, expires_at) values ($1, $2, now() + interval '1 hour')`,
      [adminId, sha256(platToken)]
    );

    const ts = Date.now();
    const pw = 'StarterFix@2026!';
    const tchEmail = `tch.${ts}@starterfix.edu`;
    const schRes = await ownerQuery<{ id: string }>(
      `insert into schools (
         code, name, display_name, status, email, phone, address_line, city, state, postal_code,
         principal_name, principal_email, contact_person_name, contact_person_email,
         academic_year_label, plan_code, created_by
       )
       values ($1, 'Starter Fix School', 'Starter Fix', 'ACTIVE', $2, '9876503333', '3 Rd', 'Salem', 'TN', '636001',
               'Principal S', $2, 'Admin S', $2, '2026-2027', 'STARTER', $3)
       returning id::text`,
      [`STF-${ts}`, tchEmail, adminId]
    );
    const schoolId = schRes.rows[0].id;

    try {
      await ownerQuery(
        `insert into subscriptions (school_id, plan_code, status, payment_status) values ($1, 'STARTER', 'ACTIVE', 'PAID')`,
        [schoolId]
      );
      await ownerQuery(
        `insert into school_users (school_id, email, full_name, password_hash, status, is_school_admin, role, permissions_json)
         values ($1, $2, 'DB Default Teacher', $3, 'ACTIVE', false, 'TEACHER', '{}'::jsonb)`,
        [schoolId, tchEmail, hashPassword(pw)]
      );

      // Simulate legacy platform lock on academics.manage
      await request(platformApp)
        .put(`/api/v1/platform/schools/${schoolId}/overrides`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({ featureKey: 'academics.manage', enabled: false, reason: 'Legacy test lock' })
        .expect(200);

      // Suspend school -> Activate school -> subscription must resume to ACTIVE!
      await request(platformApp)
        .post(`/api/v1/platform/schools/${schoolId}/suspend`)
        .set('Authorization', `Bearer ${platToken}`)
        .expect(200);

      await request(platformApp)
        .post(`/api/v1/platform/schools/${schoolId}/activate`)
        .set('Authorization', `Bearer ${platToken}`)
        .expect(200);

      // Super Admin toggles academics.manage (locked) + admissions.manage (out-of-plan on STARTER) ON via Workday toggle
      const enableRes = await request(platformApp)
        .put(`/api/v1/platform/schools/${schoolId}/modules`)
        .set('Authorization', `Bearer ${platToken}`)
        .send({
          updates: [
            { featureKey: 'academics.manage', enabled: true },
            { featureKey: 'admissions.manage', enabled: true },
          ],
          reason: 'Enable modules via Workday configurator',
        });
      expect(enableRes.status).toBe(200);
      const acadMod = enableRes.body.data.modules.find((m: any) => m.key === 'academics.manage');
      const admMod = enableRes.body.data.modules.find((m: any) => m.key === 'admissions.manage');
      expect(acadMod.effectiveEnabled).toBe(true);
      expect(admMod.planAllowed).toBe(true);
      expect(admMod.effectiveEnabled).toBe(true);

      // Dev demo fixture school ('SCH-XYRA-01') resolves entitlements cleanly in non-prod
      const demoEnt = await resolveSchoolEntitlements('SCH-XYRA-01', 'TEACHER');
      expect(demoEnt.ok).toBe(true);

      // DB teacher with permissions_json='{}' gets default Teacher permissions and passes communication + classes
      const loginTch = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ identifier: tchEmail, password: pw });
      expect(loginTch.status).toBe(200);
      expect(loginTch.body.data.user.permissions.canMarkAttendance).toBe(true);
      expect(loginTch.body.data.user.permissions.canCommunicateWithParents).toBe(true);
      const tchToken = loginTch.body.data.token as string;

      const clsRes = await request(app)
        .get('/api/v1/staff/teacher/classes')
        .set('Authorization', `Bearer ${tchToken}`);
      expect(clsRes.status).toBe(200);

      const commRes = await request(app)
        .get('/api/v1/staff/teacher/communication')
        .set('Authorization', `Bearer ${tchToken}`);
      expect(commRes.status).toBe(200);
    } finally {
      await ownerQuery(`delete from platform_sessions where token_hash = $1`, [sha256(platToken)]);
      await ownerQuery(`delete from school_sessions where school_id = $1`, [schoolId]);
      await ownerQuery(`delete from schools where id = $1`, [schoolId]);
    }
  }, 15_000);
});
