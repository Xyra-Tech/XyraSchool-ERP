// ==============================================================================
// XyraTech School ERP — Centralized Timetable, HOD Review, Swaps & Substitutes Router
// ==============================================================================

import { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  CentralTimetableEntry,
  HodTimetableWorkspaceBundle,
  PeriodSwapRequest,
  SubstituteAssignmentRecord,
  TeacherTimetableWorkspaceBundle,
  TimetableDay,
  TimetableManagementBundle,
  TimetableSubjectAllocation,
  TimetableVersion,
} from '@xyratech/shared-types/staff';
import {
  autoGenerateTimetableEntries,
  buildHodReviewRecords,
  checkSwapRequestConflicts,
  createDefaultTimetableStructure,
  createTimetableNotification,
  detectTimetableConflicts,
  findSubstituteCandidates,
  getMaxPeriodsForDay,
  getPeriodTimes,
  rebuildPeriodDefinitions,
  syncPublishedTimetableToPortals,
} from '@xyratech/shared-utils/timetableEngine';
import type { PortalStateStore } from '../../app';
import { recordAudit } from '../hod/hodRoutes';

const DAYS_ENUM = z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);

const CreateVersionSchema = z.object({
  title: z.string().min(3).max(160),
  academicYearId: z.string().default('AY-2026-27'),
  mode: z.enum(['Regular', 'Examination / Temporary']).default('Regular'),
  cloneFromVersionId: z.string().optional(),
});

const UpdateStructureSchema = z.object({
  workingDays: z.array(DAYS_ENUM).min(1),
  saturdayMode: z.enum(['Full Day', 'Half Day', 'Alternate Saturdays', 'Off']),
  schoolOpenTime: z.string().min(4),
  schoolCloseTime: z.string().min(4),
  periodDurationMinutes: z.number().int().min(20).max(90),
  periodsPerDay: z.number().int().min(1).max(10),
  saturdayPeriods: z.number().int().min(0).max(10),
  assemblyTime: z.string().min(4).default('08:00 AM'),
  shortBreakLabel: z.string().min(2).default('Morning Recess'),
  shortBreakAfterPeriod: z.number().int().min(0).max(9),
  shortBreakDurationMinutes: z.number().int().min(0).max(45),
  lunchBreakLabel: z.string().min(2).default('Lunch Break'),
  lunchBreakAfterPeriod: z.number().int().min(0).max(9),
  lunchBreakDurationMinutes: z.number().int().min(0).max(90),
  specialPeriodLabel: z.string().optional(),
  rooms: z.array(z.string().min(2)).min(1),
  labs: z.array(z.string().min(2)).default([]),
});

const AllocationItemSchema = z.object({
  id: z.string().optional(),
  classSectionId: z.string().min(2),
  classLabel: z.string().min(2),
  department: z.string().min(2),
  subjectCode: z.string().min(2),
  subjectName: z.string().min(2),
  teacherEmployeeId: z.string().min(3),
  teacherName: z.string().min(2),
  periodsPerWeek: z.number().int().min(1).max(15),
  practicalPeriodsPerWeek: z.number().int().min(0).max(10).default(0),
  requiresDoublePeriod: z.boolean().default(false),
  requiresLab: z.boolean().default(false),
  preferredRoom: z.string().min(2),
  labRoom: z.string().optional(),
  maxTeacherWeeklyPeriods: z.number().int().min(1).max(45).default(24),
  teacherUnavailableSlots: z
    .array(z.object({ day: DAYS_ENUM, periodNumber: z.number().int().min(1).max(10) }))
    .optional(),
});

const SlotMutationSchema = z.object({
  action: z.enum(['SET', 'MOVE', 'TOGGLE_LOCK', 'CLEAR']),
  entryId: z.string().optional(),
  day: DAYS_ENUM.optional(),
  periodNumber: z.number().int().min(1).max(10).optional(),
  targetDay: DAYS_ENUM.optional(),
  targetPeriodNumber: z.number().int().min(1).max(10).optional(),
  classSectionId: z.string().optional(),
  classLabel: z.string().optional(),
  subjectCode: z.string().optional(),
  subjectName: z.string().optional(),
  department: z.string().optional(),
  teacherEmployeeId: z.string().optional(),
  teacherName: z.string().optional(),
  room: z.string().optional(),
  isPractical: z.boolean().optional(),
  isDoublePeriod: z.boolean().optional(),
  isLocked: z.boolean().optional(),
});

const HodReviewSchema = z.object({
  department: z.string().min(2),
  decision: z.enum(['Verified', 'Changes Requested']),
  comments: z.string().max(500).optional(),
});

const SwapCreateSchema = z.object({
  classSectionId: z.string().min(2),
  fromDay: DAYS_ENUM,
  fromPeriod: z.number().int().min(1).max(10),
  targetTeacherEmployeeId: z.string().min(3),
  targetDay: DAYS_ENUM,
  targetPeriod: z.number().int().min(1).max(10),
  reason: z.string().min(5).max(400),
});

const SubstituteCreateSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  day: DAYS_ENUM,
  periodNumber: z.number().int().min(1).max(10),
  classSectionId: z.string().min(2),
  absentTeacherEmployeeId: z.string().min(3),
  substituteTeacherEmployeeId: z.string().min(3),
  reason: z.string().min(3).max(300).default('Staff leave / official duty coverage'),
});

export function registerCentralTimetableRoutes(
  app: Express,
  store: PortalStateStore,
  requireStaffAuth: (req: Request, res: Response, next: NextFunction) => void
): void {
  const requireTimetableOperator = (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    if (
      user.role === 'PRINCIPAL' ||
      (user.role === 'ADMINISTRATIVE_STAFF' &&
        (user.permissions.canManageAcademics || user.permissions.canManageTimetable))
    ) {
      next();
      return;
    }
    res.status(403).json({
      success: false,
      code: 'FORBIDDEN_TIMETABLE_OPERATOR',
      message: 'Centralized timetable operation is restricted to Administrative Staff (Academic Operations) and the Principal.',
    });
  };

  const requirePrincipalOnly = (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user || user.role !== 'PRINCIPAL') {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_PRINCIPAL_ONLY',
        message: 'Final timetable approval and school-wide publication authority rests exclusively with the Principal.',
      });
      return;
    }
    next();
  };

  const requireAcademicStaff = (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user || (user.role !== 'PRINCIPAL' && user.role !== 'HOD' && user.role !== 'TEACHER')) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Teaching workspace access required' });
      return;
    }
    next();
  };

  const requireHodOrPrincipal = (req: Request, res: Response, next: NextFunction): void => {
    const user = req.staffUser;
    if (!user || (user.role !== 'HOD' && user.role !== 'PRINCIPAL')) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'HOD or Principal access required' });
      return;
    }
    next();
  };

  const findVersion = (schoolId: string, versionId: string | string[]): TimetableVersion | undefined => {
    const id = Array.isArray(versionId) ? versionId[0] : versionId;
    return store.timetableVersions.find((v) => v.id === id && v.schoolId === schoolId);
  };

  const getPublishedVersion = (schoolId: string): TimetableVersion | undefined =>
    store.timetableVersions.find((v) => v.schoolId === schoolId && v.status === 'Published') ||
    store.timetableVersions.find((v) => v.schoolId === schoolId);

  const buildManagementBundle = (schoolId: string): TimetableManagementBundle => {
    const versions = store.timetableVersions
      .filter((v) => v.schoolId === schoolId)
      .sort((a, b) => b.versionNumber - a.versionNumber);
    const draftOrReview = versions.find(
      (v) =>
        v.status === 'Draft' ||
        v.status === 'Submitted for HOD Review' ||
        v.status === 'HOD Reviewed' ||
        v.status === 'Returned for Correction'
    );
    const published = versions.find((v) => v.status === 'Published');
    const teachers = store.staffAccounts
      .filter(
        (a) =>
          a.user.schoolId === schoolId &&
          a.user.accountStatus === 'ACTIVE' &&
          (a.user.role === 'TEACHER' ||
            a.user.role === 'HOD' ||
            (a.user.role === 'PRINCIPAL' &&
              (a.user.assignedSubjectCodes.length > 0 || Boolean(a.user.classTeacherOf))))
      )
      .map((a) => ({
        employeeId: a.user.employeeId,
        fullName: a.user.fullName,
        department: a.user.department,
        designation: a.user.designation,
        role: a.user.role,
        assignedSubjectCodes: a.user.assignedSubjectCodes,
        assignedClassSections: a.user.assignedClassSections,
      }));

    return {
      versions,
      activeVersionId: (draftOrReview || published || versions[0])?.id || '',
      publishedVersionId: published?.id,
      swapRequests: store.periodSwapRequests.filter((s) => s.schoolId === schoolId),
      substituteAssignments: store.substituteAssignments.filter((s) => s.schoolId === schoolId),
      teachers,
      classSections: store.classSections.filter((c) => c.schoolId === schoolId),
      academicYears: store.academicYears.filter((y) => y.schoolId === schoolId),
      subjects: store.teacherSubjects,
      notifications: store.teacherNotifications.filter((n) => n.category === 'Timetable'),
    };
  };

  // ----------------------------------------------------------------------------
  // 1. Central Workspace & Version Management (Admin Staff + Principal)
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/timetable/central/workspace', requireStaffAuth, requireTimetableOperator, (req, res) => {
    res.json({ success: true, data: buildManagementBundle(req.staffUser!.schoolId) });
  });

  app.post('/api/v1/staff/timetable/central/versions', requireStaffAuth, requireTimetableOperator, (req, res) => {
    const actor = req.staffUser!;
    const parsed = CreateVersionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid version input' });
      return;
    }

    const schoolVersions = store.timetableVersions.filter((v) => v.schoolId === actor.schoolId);
    const nextNum = Math.max(0, ...schoolVersions.map((v) => v.versionNumber)) + 1;
    const ay = store.academicYears.find((y) => y.id === parsed.data.academicYearId);
    const cloneSource = parsed.data.cloneFromVersionId
      ? findVersion(actor.schoolId, parsed.data.cloneFromVersionId)
      : getPublishedVersion(actor.schoolId);

    const structure = cloneSource
      ? JSON.parse(JSON.stringify(cloneSource.structure))
      : createDefaultTimetableStructure(parsed.data.academicYearId, ay?.label || actor.academicYear);
    structure.academicYearId = parsed.data.academicYearId;
    structure.academicYearLabel = ay?.label || actor.academicYear;

    const allocations: TimetableSubjectAllocation[] = cloneSource
      ? JSON.parse(JSON.stringify(cloneSource.allocations)).map((a: TimetableSubjectAllocation) => ({
          ...a,
          academicYearId: parsed.data.academicYearId,
        }))
      : [];
    const entries: CentralTimetableEntry[] = cloneSource
      ? JSON.parse(JSON.stringify(cloneSource.entries))
      : [];

    const version: TimetableVersion = {
      id: `ttv-${Date.now()}`,
      schoolId: actor.schoolId,
      academicYearId: parsed.data.academicYearId,
      academicYearLabel: ay?.label || actor.academicYear,
      versionNumber: nextNum,
      title: parsed.data.title,
      mode: parsed.data.mode,
      status: 'Draft',
      createdByEmployeeId: actor.employeeId,
      createdByName: actor.fullName,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      structure,
      allocations,
      entries,
      conflicts: detectTimetableConflicts(structure, allocations, entries),
      hodReviews: buildHodReviewRecords(allocations, store.staffAccounts, actor.schoolId),
      history: [
        {
          timestamp: new Date().toISOString(),
          actorEmployeeId: actor.employeeId,
          actorName: actor.fullName,
          actorRole: actor.role,
          action: `Created Timetable Draft v${nextNum} (${parsed.data.mode})`,
        },
      ],
    };

    store.timetableVersions.unshift(version);
    recordAudit(store, actor, {
      category: 'Timetable',
      action: 'CREATED_TIMETABLE_VERSION',
      targetType: 'TimetableVersion',
      targetId: `${version.id} (v${version.versionNumber})`,
      newValue: `${version.title} [${version.mode}]`,
    });

    res.status(201).json({ success: true, data: version });
  });

  app.patch(
    '/api/v1/staff/timetable/central/versions/:versionId/structure',
    requireStaffAuth,
    requireTimetableOperator,
    (req, res) => {
      const actor = req.staffUser!;
      const version = findVersion(actor.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }
      if (version.status === 'Published') {
        res.status(409).json({
          success: false,
          code: 'PUBLISHED_IMMUTABLE',
          message: 'Published timetables cannot be edited directly. Create a Draft version or use Principal Emergency Override.',
        });
        return;
      }

      const parsed = UpdateStructureSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid structure configuration' });
        return;
      }

      const d = parsed.data;
      const base = {
        ...version.structure,
        ...d,
      };
      version.structure = {
        ...base,
        periodDefinitions: rebuildPeriodDefinitions(base),
      };

      // Update entry timestamps cleanly for modified timings & remove entries outside configured workingDays / max periods
      version.entries = version.entries
        .filter((e) => e.periodNumber <= getMaxPeriodsForDay(version.structure, e.day))
        .map((e) => ({
          ...e,
          ...getPeriodTimes(version.structure, e.periodNumber),
        }));
      version.conflicts = detectTimetableConflicts(version.structure, version.allocations, version.entries);
      version.updatedAt = new Date().toISOString();
      version.history.unshift({
        timestamp: version.updatedAt,
        actorEmployeeId: actor.employeeId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'Updated Timetable Structure & School Timings',
      });

      recordAudit(store, actor, {
        category: 'Timetable',
        action: 'UPDATED_TIMETABLE_STRUCTURE',
        targetType: 'TimetableVersion',
        targetId: version.id,
        newValue: `${d.workingDays.length} days, ${d.periodsPerDay} periods/day (${d.periodDurationMinutes}m)`,
      });

      res.json({ success: true, data: version });
    }
  );

  // ----------------------------------------------------------------------------
  // 2. Subject & Teacher Workload Allocations (Operator OR HOD for own Dept)
  // ----------------------------------------------------------------------------
  app.put('/api/v1/staff/timetable/central/versions/:versionId/allocations', requireStaffAuth, (req, res) => {
    const actor = req.staffUser!;
    const version = findVersion(actor.schoolId, req.params.versionId);
    if (!version) {
      res.status(404).json({ success: false, message: 'Timetable version not found' });
      return;
    }
    if (version.status === 'Published') {
      res.status(409).json({
        success: false,
        code: 'PUBLISHED_IMMUTABLE',
        message: 'Published timetable allocations cannot be modified directly. Clone into a new Draft version first.',
      });
      return;
    }

    const isOperator =
      actor.role === 'PRINCIPAL' ||
      (actor.role === 'ADMINISTRATIVE_STAFF' &&
        (actor.permissions.canManageAcademics || actor.permissions.canManageTimetable));
    const isHod = actor.role === 'HOD';
    if (!isOperator && !isHod) {
      res.status(403).json({ success: false, code: 'FORBIDDEN_ROLE', message: 'Not authorized to update timetable allocations' });
      return;
    }

    const parsed = z.array(AllocationItemSchema).safeParse(req.body?.allocations);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid allocation rows' });
      return;
    }

    const incoming = parsed.data;
    if (isHod) {
      const managedDept = (actor.managedDepartment || actor.department).toLowerCase();
      const unauthorized = incoming.find((item) => item.department.toLowerCase() !== managedDept);
      if (unauthorized) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_DEPARTMENT_SCOPE',
          message: `HOD of ${actor.managedDepartment || actor.department} cannot modify ${unauthorized.department} department allocations.`,
        });
        return;
      }
      // Replace only HOD's department rows, preserving other departments untouched
      const otherDepts = version.allocations.filter((a) => a.department.toLowerCase() !== managedDept);
      const updatedDept: TimetableSubjectAllocation[] = incoming.map((a, idx) => ({
        ...a,
        id: a.id || `alloc-${Date.now()}-${idx}`,
        schoolId: actor.schoolId,
        academicYearId: version.academicYearId,
      }));
      version.allocations = [...otherDepts, ...updatedDept];
    } else {
      version.allocations = incoming.map((a, idx) => ({
        ...a,
        id: a.id || `alloc-${Date.now()}-${idx}`,
        schoolId: actor.schoolId,
        academicYearId: version.academicYearId,
      }));
    }

    version.conflicts = detectTimetableConflicts(version.structure, version.allocations, version.entries);
    version.hodReviews = buildHodReviewRecords(version.allocations, store.staffAccounts, actor.schoolId);
    version.updatedAt = new Date().toISOString();
    version.history.unshift({
      timestamp: version.updatedAt,
      actorEmployeeId: actor.employeeId,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: isHod ? `Updated ${actor.managedDepartment || actor.department} Subject Allocations` : 'Updated Subject Allocations',
    });

    recordAudit(store, actor, {
      category: 'Timetable',
      action: 'UPDATED_SUBJECT_ALLOCATIONS',
      targetType: 'TimetableVersion',
      targetId: version.id,
      newValue: `${version.allocations.length} allocation rules`,
    });

    res.json({ success: true, data: version });
  });

  // ----------------------------------------------------------------------------
  // 3. Automatic Timetable Generator & Manual Drag/Drop Slot Editor
  // ----------------------------------------------------------------------------
  app.post(
    '/api/v1/staff/timetable/central/versions/:versionId/auto-generate',
    requireStaffAuth,
    requireTimetableOperator,
    (req, res) => {
      const actor = req.staffUser!;
      const version = findVersion(actor.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }
      if (version.status === 'Published') {
        res.status(409).json({
          success: false,
          code: 'PUBLISHED_IMMUTABLE',
          message: 'Cannot regenerate an already Published timetable. Clone it as a Draft first.',
        });
        return;
      }

      const preserveLocked = Boolean(req.body?.preserveLocked);
      const gen = autoGenerateTimetableEntries({
        structure: version.structure,
        allocations: version.allocations,
        existingEntries: version.entries,
        preserveLocked,
      });

      version.entries = gen.entries;
      version.conflicts = gen.conflicts;
      version.updatedAt = new Date().toISOString();

      if (!gen.possible) {
        res.status(409).json({
          success: false,
          code: 'IMPOSSIBLE_TIMETABLE_CONSTRAINTS',
          message: gen.impossibleReasons[0] || 'Impossible scheduling constraints detected.',
          data: {
            impossibleReasons: gen.impossibleReasons,
            conflicts: gen.conflicts,
            version,
          },
        });
        return;
      }

      version.history.unshift({
        timestamp: version.updatedAt,
        actorEmployeeId: actor.employeeId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: preserveLocked ? 'Regenerated Unlocked Periods' : 'Auto-Generated Master Timetable',
        note: `${gen.entries.length} periods scheduled; ${gen.conflicts.length} diagnostics.`,
      });

      recordAudit(store, actor, {
        category: 'Timetable',
        action: preserveLocked ? 'REGENERATED_UNLOCKED_PERIODS' : 'AUTO_GENERATED_TIMETABLE',
        targetType: 'TimetableVersion',
        targetId: version.id,
        newValue: `${gen.entries.length} entries (${gen.conflicts.filter((c) => c.severity === 'Error').length} errors)`,
      });

      res.json({ success: true, data: version });
    }
  );

  app.patch(
    '/api/v1/staff/timetable/central/versions/:versionId/slot',
    requireStaffAuth,
    requireTimetableOperator,
    (req, res) => {
      const actor = req.staffUser!;
      const version = findVersion(actor.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }
      if (version.status === 'Published') {
        res.status(409).json({
          success: false,
          code: 'PUBLISHED_IMMUTABLE',
          message: 'Published timetables cannot be altered via draft editor. Clone into Draft or use Emergency Override.',
        });
        return;
      }

      const parsed = SlotMutationSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid slot mutation' });
        return;
      }
      const d = parsed.data;

      if (d.action === 'TOGGLE_LOCK' && d.entryId) {
        const entry = version.entries.find((e) => e.id === d.entryId);
        if (!entry) {
          res.status(404).json({ success: false, message: 'Entry not found' });
          return;
        }
        entry.isLocked = d.isLocked ?? !entry.isLocked;
      } else if (d.action === 'CLEAR' && d.entryId) {
        const entry = version.entries.find((e) => e.id === d.entryId);
        if (entry?.isLocked) {
          res.status(409).json({ success: false, message: 'Unlock the fixed period before removing it.' });
          return;
        }
        version.entries = version.entries.filter((e) => e.id !== d.entryId);
      } else if (d.action === 'MOVE' && d.entryId && d.targetDay && d.targetPeriodNumber) {
        const src = version.entries.find((e) => e.id === d.entryId);
        if (!src) {
          res.status(404).json({ success: false, message: 'Source entry not found' });
          return;
        }
        if (src.isLocked) {
          res.status(409).json({ success: false, message: 'Source period is locked. Unlock before moving.' });
          return;
        }
        const existingAtTarget = version.entries.find(
          (e) =>
            e.id !== src.id &&
            e.classSectionId === src.classSectionId &&
            e.day === d.targetDay &&
            e.periodNumber === d.targetPeriodNumber
        );
        if (existingAtTarget?.isLocked) {
          res.status(409).json({ success: false, message: 'Destination slot contains a locked fixed period.' });
          return;
        }

        const oldDay = src.day;
        const oldPeriod = src.periodNumber;
        const targetTimes = getPeriodTimes(version.structure, d.targetPeriodNumber);
        const oldTimes = getPeriodTimes(version.structure, oldPeriod);

        src.day = d.targetDay;
        src.periodNumber = d.targetPeriodNumber;
        src.startTime = targetTimes.startTime;
        src.endTime = targetTimes.endTime;
        if (d.room) src.room = d.room;

        if (existingAtTarget) {
          existingAtTarget.day = oldDay;
          existingAtTarget.periodNumber = oldPeriod;
          existingAtTarget.startTime = oldTimes.startTime;
          existingAtTarget.endTime = oldTimes.endTime;
        }
      } else if (d.action === 'SET' && d.day && d.periodNumber && d.classSectionId && d.subjectCode && d.teacherEmployeeId) {
        const times = getPeriodTimes(version.structure, d.periodNumber);
        const existing = version.entries.find(
          (e) =>
            e.classSectionId === d.classSectionId &&
            e.day === d.day &&
            e.periodNumber === d.periodNumber
        );
        if (existing?.isLocked && d.isLocked !== false) {
          res.status(409).json({ success: false, message: 'Period is locked. Unlock it to reassign.' });
          return;
        }
        if (existing) {
          existing.subjectCode = d.subjectCode;
          existing.subjectName = d.subjectName || existing.subjectName;
          existing.department = d.department || existing.department;
          existing.teacherEmployeeId = d.teacherEmployeeId;
          existing.teacherName = d.teacherName || existing.teacherName;
          existing.room = d.room || existing.room;
          existing.isPractical = Boolean(d.isPractical);
          existing.isDoublePeriod = Boolean(d.isDoublePeriod);
          if (typeof d.isLocked === 'boolean') existing.isLocked = d.isLocked;
        } else {
          version.entries.push({
            id: `ct-${d.classSectionId}-${d.day}-p${d.periodNumber}-${Date.now()}`,
            day: d.day,
            periodNumber: d.periodNumber,
            startTime: times.startTime,
            endTime: times.endTime,
            classSectionId: d.classSectionId,
            classLabel: d.classLabel || d.classSectionId,
            subjectCode: d.subjectCode,
            subjectName: d.subjectName || d.subjectCode,
            department: d.department || 'General',
            teacherEmployeeId: d.teacherEmployeeId,
            teacherName: d.teacherName || d.teacherEmployeeId,
            room: d.room || 'Rm 204',
            isPractical: Boolean(d.isPractical),
            isDoublePeriod: Boolean(d.isDoublePeriod),
            isLocked: Boolean(d.isLocked),
          });
        }
      }

      version.conflicts = detectTimetableConflicts(version.structure, version.allocations, version.entries);
      version.updatedAt = new Date().toISOString();
      res.json({ success: true, data: version });
    }
  );

  // ----------------------------------------------------------------------------
  // 4. Mandatory HOD Review & Principal Final Approval / Publication
  // ----------------------------------------------------------------------------
  app.post(
    '/api/v1/staff/timetable/central/versions/:versionId/submit-hod',
    requireStaffAuth,
    requireTimetableOperator,
    (req, res) => {
      const actor = req.staffUser!;
      const version = findVersion(actor.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }
      if (version.status === 'Published') {
        res.status(409).json({ success: false, message: 'Timetable is already Published.' });
        return;
      }
      const errConflicts = version.conflicts.filter((c) => c.severity === 'Error');
      if (errConflicts.length > 0 && !req.body?.allowWithWarnings) {
        res.status(409).json({
          success: false,
          code: 'TIMETABLE_CONFLICTS_UNRESOLVED',
          message: `Resolve ${errConflicts.length} critical conflict(s) before submitting for HOD review (${errConflicts[0].description}).`,
        });
        return;
      }

      version.status = 'Submitted for HOD Review';
      version.hodReviews = buildHodReviewRecords(version.allocations, store.staffAccounts, actor.schoolId);
      version.updatedAt = new Date().toISOString();
      version.history.unshift({
        timestamp: version.updatedAt,
        actorEmployeeId: actor.employeeId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'Submitted Timetable for Mandatory HOD Department Review',
      });

      for (const rev of version.hodReviews) {
        store.teacherNotifications.unshift(
          createTimetableNotification({
            title: `HOD Timetable Verification Required (${rev.department})`,
            message: `${actor.fullName} submitted "${version.title}" (v${version.versionNumber}) for department verification.`,
            recipientEmployeeId: rev.hodEmployeeId,
            targetRoute: '/staff/hod/department/timetable',
          })
        );
      }

      recordAudit(store, actor, {
        category: 'Timetable',
        action: 'SUBMITTED_TIMETABLE_FOR_HOD_REVIEW',
        targetType: 'TimetableVersion',
        targetId: version.id,
      });

      res.json({ success: true, data: version });
    }
  );

  app.post(
    '/api/v1/staff/timetable/central/versions/:versionId/hod-review',
    requireStaffAuth,
    requireHodOrPrincipal,
    (req, res) => {
      const actor = req.staffUser!;
      const version = findVersion(actor.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }

      const parsed = HodReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid review payload' });
        return;
      }
      const { department, decision, comments } = parsed.data;
      const managedDept = (actor.managedDepartment || actor.department).toLowerCase();

      if (actor.role === 'HOD' && department.toLowerCase() !== managedDept) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_DEPARTMENT_SCOPE',
          message: `HOD of ${actor.managedDepartment || actor.department} cannot review or modify ${department}'s timetable.`,
        });
        return;
      }
      if (decision === 'Changes Requested' && (!comments || comments.trim().length < 5)) {
        res.status(422).json({ success: false, message: 'Provide clear comments (min 5 chars) when requesting timetable changes.' });
        return;
      }

      const rev = version.hodReviews.find((r) => r.department.toLowerCase() === department.toLowerCase());
      if (!rev) {
        version.hodReviews.push({
          id: `rev-${Date.now()}`,
          department,
          hodEmployeeId: actor.employeeId,
          hodName: actor.fullName,
          decision,
          comments,
          reviewedAt: new Date().toISOString(),
        });
      } else {
        rev.decision = decision;
        rev.comments = comments;
        rev.hodEmployeeId = actor.employeeId;
        rev.hodName = actor.fullName;
        rev.reviewedAt = new Date().toISOString();
      }

      if (decision === 'Changes Requested') {
        version.status = 'Returned for Correction';
      } else if (version.hodReviews.every((r) => r.decision === 'Verified')) {
        version.status = 'HOD Reviewed';
      }

      version.updatedAt = new Date().toISOString();
      version.history.unshift({
        timestamp: version.updatedAt,
        actorEmployeeId: actor.employeeId,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: `HOD Review (${department}): ${decision}`,
        note: comments,
      });

      store.teacherNotifications.unshift(
        createTimetableNotification({
          title: `HOD Review (${department}): ${decision}`,
          message: `${actor.fullName} marked "${version.title}" as ${decision}${comments ? ` — ${comments}` : ''}.`,
          recipientEmployeeId: version.createdByEmployeeId,
          targetRoute: '/staff/admin/timetable',
        })
      );

      recordAudit(store, actor, {
        category: 'Timetable',
        action: decision === 'Verified' ? 'HOD_VERIFIED_TIMETABLE' : 'HOD_REQUESTED_TIMETABLE_CHANGES',
        targetType: 'TimetableVersion',
        targetId: `${version.id} (${department})`,
        reason: comments,
      });

      res.json({ success: true, data: version });
    }
  );

  app.post(
    '/api/v1/staff/timetable/central/versions/:versionId/publish',
    requireStaffAuth,
    requirePrincipalOnly,
    (req, res) => {
      const principal = req.staffUser!;
      const version = findVersion(principal.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }

      const emergencyOverride = Boolean(req.body?.emergencyOverride);
      const emergencyNote = String(req.body?.emergencyNote || '').trim();
      const errConflicts = version.conflicts.filter((c) => c.severity === 'Error');

      if (!emergencyOverride && errConflicts.length > 0) {
        res.status(409).json({
          success: false,
          code: 'TIMETABLE_CONFLICTS_UNRESOLVED',
          message: `Cannot publish while ${errConflicts.length} critical conflict(s) exist (${errConflicts[0].description}).`,
        });
        return;
      }

      const unverifiedDepts = version.hodReviews.filter((r) => r.decision !== 'Verified');
      if (!emergencyOverride && unverifiedDepts.length > 0 && version.mode === 'Regular') {
        res.status(409).json({
          success: false,
          code: 'HOD_REVIEW_PENDING',
          message: `Mandatory HOD review pending/returned for: ${unverifiedDepts.map((u) => u.department).join(', ')}.`,
        });
        return;
      }

      // Preserve prior published version in history (#1, #9 Safeguards)
      const prevPublished = store.timetableVersions.find(
        (v) => v.schoolId === principal.schoolId && v.status === 'Published' && v.id !== version.id
      );
      if (prevPublished) {
        prevPublished.status = 'Archived';
        version.previousPublishedVersionId = prevPublished.id;
      }

      version.status = 'Published';
      version.publishedByName = `${principal.fullName} (Principal)`;
      version.publishedAt = new Date().toISOString();
      version.updatedAt = version.publishedAt;
      if (emergencyOverride && emergencyNote) {
        version.emergencyNote = emergencyNote;
      }
      version.history.unshift({
        timestamp: version.publishedAt,
        actorEmployeeId: principal.employeeId,
        actorName: principal.fullName,
        actorRole: principal.role,
        action: emergencyOverride
          ? 'Principal Emergency Authorized & Published Timetable'
          : 'Principal Approved & Published Final Timetable',
        note: emergencyNote || undefined,
      });

      syncPublishedTimetableToPortals({
        version,
        staffAccounts: store.staffAccounts,
        students: store.students,
        teacherTimetables: store.teacherTimetables,
        substitutes: store.substituteAssignments,
      });

      // Notify all teachers & HODs
      for (const acc of store.staffAccounts) {
        if (acc.user.schoolId !== principal.schoolId) continue;
        if (acc.user.role === 'TEACHER' || acc.user.role === 'HOD' || acc.user.role === 'PRINCIPAL') {
          store.teacherNotifications.unshift(
            createTimetableNotification({
              title: `Timetable Published: ${version.title} (v${version.versionNumber})`,
              message: `Principal ${principal.fullName} published ${version.mode} timetable v${version.versionNumber}. Check your updated schedule.`,
              recipientEmployeeId: acc.user.employeeId,
              targetRoute: acc.user.role === 'HOD' ? '/staff/hod/teaching/timetable' : '/staff/teacher/timetable',
            })
          );
        }
      }

      recordAudit(store, principal, {
        category: 'Timetable',
        action: emergencyOverride ? 'PRINCIPAL_EMERGENCY_PUBLISHED_TIMETABLE' : 'PRINCIPAL_PUBLISHED_TIMETABLE',
        targetType: 'TimetableVersion',
        targetId: `${version.id} (v${version.versionNumber})`,
        previousValue: prevPublished ? `v${prevPublished.versionNumber}` : 'None',
        newValue: `v${version.versionNumber} Published`,
        reason: emergencyNote || undefined,
      });

      res.json({ success: true, data: version });
    }
  );

  app.post(
    '/api/v1/staff/timetable/central/versions/:versionId/emergency-override',
    requireStaffAuth,
    requirePrincipalOnly,
    (req, res) => {
      const principal = req.staffUser!;
      const version = findVersion(principal.schoolId, req.params.versionId);
      if (!version) {
        res.status(404).json({ success: false, message: 'Timetable version not found' });
        return;
      }
      const { day, periodNumber, classSectionId, subjectCode, subjectName, teacherEmployeeId, teacherName, room, reason } =
        req.body || {};
      if (!day || !periodNumber || !classSectionId || !subjectCode || !teacherEmployeeId || !reason) {
        res.status(422).json({ success: false, message: 'Day, period, class section, subject, teacher and emergency reason are required.' });
        return;
      }

      const times = getPeriodTimes(version.structure, Number(periodNumber));
      const existing = version.entries.find(
        (e) => e.classSectionId === classSectionId && e.day === day && e.periodNumber === Number(periodNumber)
      );
      if (existing) {
        existing.subjectCode = String(subjectCode);
        existing.subjectName = String(subjectName || subjectCode);
        existing.teacherEmployeeId = String(teacherEmployeeId);
        existing.teacherName = String(teacherName || teacherEmployeeId);
        existing.room = String(room || existing.room);
        existing.isTemporaryOverride = true;
        existing.overrideNote = String(reason);
      } else {
        version.entries.push({
          id: `ct-emg-${Date.now()}`,
          day: day as TimetableDay,
          periodNumber: Number(periodNumber),
          startTime: times.startTime,
          endTime: times.endTime,
          classSectionId: String(classSectionId),
          classLabel: String(classSectionId),
          subjectCode: String(subjectCode),
          subjectName: String(subjectName || subjectCode),
          department: 'General',
          teacherEmployeeId: String(teacherEmployeeId),
          teacherName: String(teacherName || teacherEmployeeId),
          room: String(room || 'Rm 204'),
          isTemporaryOverride: true,
          overrideNote: String(reason),
        });
      }

      version.conflicts = detectTimetableConflicts(version.structure, version.allocations, version.entries);
      version.emergencyNote = String(reason);
      version.updatedAt = new Date().toISOString();
      version.history.unshift({
        timestamp: version.updatedAt,
        actorEmployeeId: principal.employeeId,
        actorName: principal.fullName,
        actorRole: principal.role,
        action: `Principal Emergency Change (${classSectionId} ${day} P${periodNumber})`,
        note: String(reason),
      });

      if (version.status === 'Published') {
        syncPublishedTimetableToPortals({
          version,
          staffAccounts: store.staffAccounts,
          students: store.students,
          teacherTimetables: store.teacherTimetables,
          substitutes: store.substituteAssignments,
        });
      }

      store.teacherNotifications.unshift(
        createTimetableNotification({
          title: `Emergency Timetable Change: ${classSectionId} (${day} P${periodNumber})`,
          message: `Principal ${principal.fullName} updated ${classSectionId} ${day} P${periodNumber} -> ${subjectName || subjectCode} (${teacherName || teacherEmployeeId}). Reason: ${reason}`,
          recipientEmployeeId: String(teacherEmployeeId),
          targetRoute: '/staff/teacher/timetable',
        })
      );

      recordAudit(store, principal, {
        category: 'Timetable',
        action: 'PRINCIPAL_EMERGENCY_TIMETABLE_OVERRIDE',
        targetType: 'TimetableVersion',
        targetId: `${version.id} (${classSectionId} ${day} P${periodNumber})`,
        reason: String(reason),
      });

      res.json({ success: true, data: version });
    }
  );

  // ----------------------------------------------------------------------------
  // 5. HOD Department Timetable Workspace
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/hod/timetable/workspace', requireStaffAuth, requireHodOrPrincipal, (req, res) => {
    const hod = req.staffUser!;
    const reqDept = typeof req.query.department === 'string' ? req.query.department : undefined;
    const managedDept = hod.managedDepartment || hod.department;
    if (hod.role === 'HOD' && reqDept && reqDept.toLowerCase() !== managedDept.toLowerCase()) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_DEPARTMENT_SCOPE',
        message: `HOD of ${managedDept} cannot inspect or modify ${reqDept} department timetable.`,
      });
      return;
    }

    const targetDept = hod.role === 'PRINCIPAL' && reqDept ? reqDept : managedDept;
    const versions = store.timetableVersions.filter((v) => v.schoolId === hod.schoolId);
    const publishedVersion = versions.find((v) => v.status === 'Published');
    const pendingDraft = versions.find(
      (v) =>
        v.status === 'Submitted for HOD Review' ||
        v.status === 'Draft' ||
        v.status === 'HOD Reviewed' ||
        v.status === 'Returned for Correction'
    );
    const activeVersion = pendingDraft || publishedVersion;

    const deptAllocations = (activeVersion?.allocations || []).filter(
      (a) => a.department.toLowerCase() === targetDept.toLowerCase()
    );
    const deptAccounts = store.staffAccounts.filter(
      (a) =>
        a.user.schoolId === hod.schoolId &&
        a.user.department.toLowerCase() === targetDept.toLowerCase() &&
        (a.user.role === 'TEACHER' || a.user.role === 'HOD')
    );

    const departmentTeacherSchedules = deptAccounts.map((a) => {
      const slots = store.teacherTimetables[a.user.employeeId] || [];
      const allocForTeacher = deptAllocations.find((x) => x.teacherEmployeeId === a.user.employeeId);
      const teachingCount = slots.filter((s) => !s.isFreePeriod).length;
      const freeCount = slots.filter((s) => s.isFreePeriod).length;
      return {
        employeeId: a.user.employeeId,
        fullName: a.user.fullName,
        designation: a.user.designation,
        weeklyPeriods: teachingCount,
        maxWeeklyPeriods: allocForTeacher?.maxTeacherWeeklyPeriods || 24,
        freePeriodsCount: freeCount,
        slots,
      };
    });

    const deptEmployeeIds = new Set(deptAccounts.map((a) => a.user.employeeId));
    const departmentConflicts = (activeVersion?.conflicts || []).filter(
      (c) =>
        c.department?.toLowerCase() === targetDept.toLowerCase() ||
        deptAccounts.some((a) => c.description.includes(a.user.fullName))
    );

    const myReview = activeVersion?.hodReviews.find(
      (r) => r.department.toLowerCase() === targetDept.toLowerCase()
    );

    const bundle: HodTimetableWorkspaceBundle = {
      departmentName: targetDept,
      activeVersion,
      publishedVersion,
      myReview,
      departmentAllocations: deptAllocations,
      departmentTeacherSchedules,
      departmentConflicts,
      departmentSwaps: store.periodSwapRequests.filter(
        (s) =>
          s.schoolId === hod.schoolId &&
          (s.department.toLowerCase() === targetDept.toLowerCase() ||
            deptEmployeeIds.has(s.requesterEmployeeId) ||
            deptEmployeeIds.has(s.targetTeacherEmployeeId))
      ),
      departmentSubstitutes: store.substituteAssignments.filter(
        (s) =>
          s.schoolId === hod.schoolId &&
          (deptEmployeeIds.has(s.absentTeacherEmployeeId) || deptEmployeeIds.has(s.substituteTeacherEmployeeId))
      ),
    };

    res.json({ success: true, data: bundle });
  });

  // ----------------------------------------------------------------------------
  // 6. Teacher Personal Timetable Workspace, Period Swaps & Substitutes
  // ----------------------------------------------------------------------------
  app.get('/api/v1/staff/teacher/timetable/workspace', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const staff = req.staffUser!;
    const published = getPublishedVersion(staff.schoolId);
    const slots = store.teacherTimetables[staff.employeeId] || [];
    const swapRequests = store.periodSwapRequests.filter(
      (s) =>
        s.schoolId === staff.schoolId &&
        (s.requesterEmployeeId === staff.employeeId || s.targetTeacherEmployeeId === staff.employeeId)
    );
    const substituteDuties = store.substituteAssignments.filter(
      (s) =>
        s.schoolId === staff.schoolId &&
        (s.substituteTeacherEmployeeId === staff.employeeId || s.absentTeacherEmployeeId === staff.employeeId)
    );

    const eligibleSwapTargets = (published?.entries || [])
      .filter((e) => e.teacherEmployeeId !== staff.employeeId && !e.isDoublePeriodContinuation)
      .map((e) => ({
        teacherEmployeeId: e.teacherEmployeeId,
        teacherName: e.teacherName,
        department: e.department,
        day: e.day,
        periodNumber: e.periodNumber,
        startTime: e.startTime,
        endTime: e.endTime,
        classSectionId: e.classSectionId,
        subjectCode: e.subjectCode,
        subjectName: e.subjectName,
        room: e.room,
      }));

    const bundle: TeacherTimetableWorkspaceBundle = {
      slots,
      publishedVersionTitle: published?.title,
      publishedVersionNumber: published?.versionNumber,
      publishedAt: published?.publishedAt,
      academicYearLabel: published?.academicYearLabel || staff.academicYear,
      substituteDuties,
      swapRequests,
      eligibleSwapTargets,
      timetableNotifications: store.teacherNotifications.filter(
        (n) =>
          n.category === 'Timetable' &&
          (!n.recipientEmployeeId || n.recipientEmployeeId === staff.employeeId)
      ),
    };

    res.json({ success: true, data: bundle });
  });

  app.post('/api/v1/staff/teacher/timetable/swaps', requireStaffAuth, requireAcademicStaff, (req, res) => {
    const requester = req.staffUser!;
    const published = getPublishedVersion(requester.schoolId);
    if (!published) {
      res.status(400).json({ success: false, message: 'No published timetable available for swaps.' });
      return;
    }

    const parsed = SwapCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid swap request' });
      return;
    }
    const d = parsed.data;
    if (d.targetTeacherEmployeeId === requester.employeeId) {
      res.status(400).json({ success: false, message: 'Cannot submit a period swap with yourself.' });
      return;
    }

    const fromEntry = published.entries.find(
      (e) =>
        e.classSectionId === d.classSectionId &&
        e.teacherEmployeeId === requester.employeeId &&
        e.day === d.fromDay &&
        e.periodNumber === d.fromPeriod
    );
    const targetEntry = published.entries.find(
      (e) =>
        e.classSectionId === d.classSectionId &&
        e.teacherEmployeeId === d.targetTeacherEmployeeId &&
        e.day === d.targetDay &&
        e.periodNumber === d.targetPeriod
    );
    if (!fromEntry || !targetEntry) {
      res.status(404).json({
        success: false,
        message: 'Both periods must exist in the selected class timetable before requesting a swap.',
      });
      return;
    }

    const check = checkSwapRequestConflicts({
      version: published,
      requesterEmployeeId: requester.employeeId,
      classSectionId: d.classSectionId,
      fromDay: d.fromDay,
      fromPeriod: d.fromPeriod,
      targetTeacherEmployeeId: d.targetTeacherEmployeeId,
      targetDay: d.targetDay,
      targetPeriod: d.targetPeriod,
    });

    const swap: PeriodSwapRequest = {
      id: `swap-${Date.now()}`,
      schoolId: requester.schoolId,
      academicYearId: published.academicYearId,
      requesterEmployeeId: requester.employeeId,
      requesterName: requester.fullName,
      department: fromEntry.department,
      classSectionId: d.classSectionId,
      fromDay: d.fromDay,
      fromPeriod: d.fromPeriod,
      fromSubjectCode: fromEntry.subjectCode,
      fromSubjectName: fromEntry.subjectName,
      targetTeacherEmployeeId: d.targetTeacherEmployeeId,
      targetTeacherName: targetEntry.teacherName,
      targetDay: d.targetDay,
      targetPeriod: d.targetPeriod,
      targetSubjectCode: targetEntry.subjectCode,
      targetSubjectName: targetEntry.subjectName,
      reason: d.reason,
      hasConflict: check.hasConflict,
      conflictSummary: check.conflictSummary,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };

    store.periodSwapRequests.unshift(swap);
    store.teacherNotifications.unshift(
      createTimetableNotification({
        title: `Period Swap Request (${d.classSectionId})`,
        message: `${requester.fullName} proposed swapping ${d.fromDay} P${d.fromPeriod} with your ${d.targetDay} P${d.targetPeriod}.`,
        recipientEmployeeId: d.targetTeacherEmployeeId,
        targetRoute: '/staff/teacher/timetable',
      })
    );

    recordAudit(store, requester, {
      category: 'Timetable',
      action: 'SUBMITTED_PERIOD_SWAP_REQUEST',
      targetType: 'PeriodSwapRequest',
      targetId: `${swap.id} (${d.classSectionId})`,
      newValue: `${d.fromDay} P${d.fromPeriod} <-> ${d.targetDay} P${d.targetPeriod}`,
    });

    res.status(201).json({ success: true, data: swap });
  });

  app.post('/api/v1/staff/timetable/swaps/:swapId/review', requireStaffAuth, (req, res) => {
    const reviewer = req.staffUser!;
    const swap = store.periodSwapRequests.find(
      (s) => s.id === req.params.swapId && s.schoolId === reviewer.schoolId
    );
    if (!swap) {
      res.status(404).json({ success: false, message: 'Swap request not found' });
      return;
    }

    const isOperator =
      reviewer.role === 'PRINCIPAL' ||
      (reviewer.role === 'ADMINISTRATIVE_STAFF' &&
        (reviewer.permissions.canManageAcademics || reviewer.permissions.canManageTimetable));
    const isDeptHod =
      reviewer.role === 'HOD' &&
      (reviewer.managedDepartment || reviewer.department).toLowerCase() === swap.department.toLowerCase();
    if (!isOperator && !isDeptHod) {
      res.status(403).json({
        success: false,
        code: 'FORBIDDEN_SWAP_REVIEW',
        message: 'Only Principal, Academic Admin Staff, or the matching Department HOD can review this swap.',
      });
      return;
    }

    const decision = req.body?.decision === 'Rejected' ? 'Rejected' : 'Approved';
    const comment = typeof req.body?.comment === 'string' ? req.body.comment : undefined;
    const published = getPublishedVersion(reviewer.schoolId);

    if (decision === 'Approved') {
      if (!published) {
        res.status(400).json({ success: false, message: 'No published timetable active.' });
        return;
      }
      const conflict = checkSwapRequestConflicts({
        version: published,
        requesterEmployeeId: swap.requesterEmployeeId,
        classSectionId: swap.classSectionId,
        fromDay: swap.fromDay,
        fromPeriod: swap.fromPeriod,
        targetTeacherEmployeeId: swap.targetTeacherEmployeeId,
        targetDay: swap.targetDay,
        targetPeriod: swap.targetPeriod,
      });
      if (conflict.hasConflict) {
        swap.hasConflict = true;
        swap.conflictSummary = conflict.conflictSummary;
        res.status(409).json({
          success: false,
          code: 'SWAP_CONFLICT',
          message: conflict.conflictSummary || 'Swap causes a schedule conflict.',
        });
        return;
      }

      const fromEntry = published.entries.find(
        (e) =>
          e.classSectionId === swap.classSectionId &&
          e.teacherEmployeeId === swap.requesterEmployeeId &&
          e.day === swap.fromDay &&
          e.periodNumber === swap.fromPeriod
      );
      const targetEntry = published.entries.find(
        (e) =>
          e.classSectionId === swap.classSectionId &&
          e.teacherEmployeeId === swap.targetTeacherEmployeeId &&
          e.day === swap.targetDay &&
          e.periodNumber === swap.targetPeriod
      );

      if (fromEntry && targetEntry) {
        const fromTimes = getPeriodTimes(published.structure, swap.fromPeriod);
        const toTimes = getPeriodTimes(published.structure, swap.targetPeriod);

        fromEntry.day = swap.targetDay;
        fromEntry.periodNumber = swap.targetPeriod;
        fromEntry.startTime = toTimes.startTime;
        fromEntry.endTime = toTimes.endTime;

        targetEntry.day = swap.fromDay;
        targetEntry.periodNumber = swap.fromPeriod;
        targetEntry.startTime = fromTimes.startTime;
        targetEntry.endTime = fromTimes.endTime;

        published.conflicts = detectTimetableConflicts(
          published.structure,
          published.allocations,
          published.entries
        );
        published.updatedAt = new Date().toISOString();
        published.history.unshift({
          timestamp: published.updatedAt,
          actorEmployeeId: reviewer.employeeId,
          actorName: reviewer.fullName,
          actorRole: reviewer.role,
          action: `Approved Period Swap (${swap.classSectionId}: ${swap.requesterName} <-> ${swap.targetTeacherName})`,
        });

        syncPublishedTimetableToPortals({
          version: published,
          staffAccounts: store.staffAccounts,
          students: store.students,
          teacherTimetables: store.teacherTimetables,
          substitutes: store.substituteAssignments,
        });
      }
    }

    swap.status = decision;
    swap.reviewedByName = reviewer.fullName;
    swap.reviewedAt = new Date().toISOString();
    swap.reviewerComment = comment;

    for (const empId of [swap.requesterEmployeeId, swap.targetTeacherEmployeeId]) {
      store.teacherNotifications.unshift(
        createTimetableNotification({
          title: `Period Swap ${decision} (${swap.classSectionId})`,
          message: `${reviewer.fullName} ${decision.toLowerCase()} swap between ${swap.fromDay} P${swap.fromPeriod} and ${swap.targetDay} P${swap.targetPeriod}.`,
          recipientEmployeeId: empId,
          targetRoute: '/staff/teacher/timetable',
        })
      );
    }

    recordAudit(store, reviewer, {
      category: 'Timetable',
      action: `SWAP_REQUEST_${decision.toUpperCase()}`,
      targetType: 'PeriodSwapRequest',
      targetId: swap.id,
      reason: comment,
    });

    res.json({ success: true, data: swap });
  });

  app.get('/api/v1/staff/timetable/substitutes/candidates', requireStaffAuth, (req, res) => {
    const actor = req.staffUser!;
    const isAuthorized =
      actor.role === 'PRINCIPAL' ||
      actor.role === 'HOD' ||
      (actor.role === 'ADMINISTRATIVE_STAFF' &&
        (actor.permissions.canManageAcademics || actor.permissions.canManageTimetable));
    if (!isAuthorized) {
      res.status(403).json({ success: false, message: 'Substitute lookup restricted' });
      return;
    }

    const published = getPublishedVersion(actor.schoolId);
    if (!published) {
      res.json({ success: true, data: [] });
      return;
    }

    const absentTeacherEmployeeId = String(req.query.absentTeacherEmployeeId || '');
    const day = (String(req.query.day || 'Friday') as TimetableDay);
    const periodNumber = Number(req.query.periodNumber || 1);
    const date = String(req.query.date || '2026-11-28');
    const dept = String(req.query.department || 'Science');

    const candidates = findSubstituteCandidates({
      version: published,
      staffAccounts: store.staffAccounts,
      selfAttendance: store.teacherSelfAttendance,
      absentTeacherEmployeeId,
      day,
      periodNumber,
      date,
      subjectDepartment: dept,
    });

    res.json({ success: true, data: candidates });
  });

  app.post('/api/v1/staff/timetable/substitutes', requireStaffAuth, (req, res) => {
    const actor = req.staffUser!;
    const isOperator =
      actor.role === 'PRINCIPAL' ||
      (actor.role === 'ADMINISTRATIVE_STAFF' &&
        (actor.permissions.canManageAcademics || actor.permissions.canManageTimetable));
    const isHod = actor.role === 'HOD';
    if (!isOperator && !isHod) {
      res.status(403).json({ success: false, message: 'Substitute assignment restricted' });
      return;
    }

    const parsed = SubstituteCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(422).json({ success: false, message: parsed.error.issues[0]?.message || 'Invalid substitute details' });
      return;
    }
    const d = parsed.data;
    const published = getPublishedVersion(actor.schoolId);
    if (!published) {
      res.status(400).json({ success: false, message: 'No published timetable active.' });
      return;
    }

    const slotEntry = published.entries.find(
      (e) =>
        e.classSectionId === d.classSectionId &&
        e.day === d.day &&
        e.periodNumber === d.periodNumber &&
        e.teacherEmployeeId === d.absentTeacherEmployeeId
    );
    if (!slotEntry) {
      res.status(404).json({
        success: false,
        message: `No scheduled period found for teacher ${d.absentTeacherEmployeeId} in ${d.classSectionId} on ${d.day} P${d.periodNumber}.`,
      });
      return;
    }

    if (isHod) {
      const managedDept = (actor.managedDepartment || actor.department).toLowerCase();
      if (slotEntry.department.toLowerCase() !== managedDept) {
        res.status(403).json({
          success: false,
          code: 'FORBIDDEN_DEPARTMENT_SCOPE',
          message: `HOD of ${actor.managedDepartment || actor.department} cannot assign substitutes outside their department.`,
        });
        return;
      }
    }

    // Check candidate availability conflict at (day, periodNumber)
    const busySlot = published.entries.find(
      (e) =>
        e.teacherEmployeeId === d.substituteTeacherEmployeeId &&
        e.day === d.day &&
        e.periodNumber === d.periodNumber
    );
    if (busySlot) {
      res.status(409).json({
        success: false,
        code: 'SUBSTITUTE_CONFLICT',
        message: `Selected substitute already teaches ${busySlot.classSectionId} (${busySlot.subjectName}) during ${d.day} Period ${d.periodNumber}.`,
      });
      return;
    }

    const subAcc = store.staffAccounts.find(
      (a) => a.user.employeeId === d.substituteTeacherEmployeeId && a.user.schoolId === actor.schoolId
    );
    if (!subAcc) {
      res.status(404).json({ success: false, message: 'Substitute teacher account not found.' });
      return;
    }

    const subRec: SubstituteAssignmentRecord = {
      id: `sub-${Date.now()}`,
      schoolId: actor.schoolId,
      academicYearId: published.academicYearId,
      date: d.date,
      day: d.day,
      periodNumber: d.periodNumber,
      startTime: slotEntry.startTime,
      endTime: slotEntry.endTime,
      classSectionId: slotEntry.classSectionId,
      classLabel: slotEntry.classLabel,
      subjectCode: slotEntry.subjectCode,
      subjectName: slotEntry.subjectName,
      room: slotEntry.room,
      absentTeacherEmployeeId: slotEntry.teacherEmployeeId,
      absentTeacherName: slotEntry.teacherName,
      substituteTeacherEmployeeId: subAcc.user.employeeId,
      substituteTeacherName: subAcc.user.fullName,
      assignedByName: actor.fullName,
      reason: d.reason,
      status: 'Active',
      createdAt: new Date().toISOString(),
    };

    store.substituteAssignments.unshift(subRec);
    syncPublishedTimetableToPortals({
      version: published,
      staffAccounts: store.staffAccounts,
      students: store.students,
      teacherTimetables: store.teacherTimetables,
      substitutes: store.substituteAssignments,
    });

    store.teacherNotifications.unshift(
      createTimetableNotification({
        title: `Substitute Duty Assigned: ${slotEntry.classSectionId} (${d.day} P${d.periodNumber})`,
        message: `You have been assigned to cover ${slotEntry.subjectName} for ${slotEntry.teacherName} on ${d.date} (${d.day} ${slotEntry.startTime}) in ${slotEntry.room}.`,
        recipientEmployeeId: subAcc.user.employeeId,
        targetRoute: '/staff/teacher/timetable',
      }),
      createTimetableNotification({
        title: `Substitute Arranged: ${slotEntry.classSectionId} (${d.day} P${d.periodNumber})`,
        message: `${subAcc.user.fullName} will cover your ${slotEntry.subjectName} period on ${d.date}.`,
        recipientEmployeeId: slotEntry.teacherEmployeeId,
        targetRoute: '/staff/teacher/timetable',
      })
    );

    recordAudit(store, actor, {
      category: 'Timetable',
      action: 'ASSIGNED_SUBSTITUTE_TEACHER',
      targetType: 'SubstituteAssignment',
      targetId: `${slotEntry.classSectionId} ${d.day} P${d.periodNumber}`,
      previousValue: slotEntry.teacherName,
      newValue: `${subAcc.user.fullName} (${d.date})`,
      reason: d.reason,
    });

    res.status(201).json({ success: true, data: subRec });
  });
}
