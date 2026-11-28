// ==============================================================================
// XyraTech School ERP — Centralized Timetable Generator, Conflict & Sync Engine
// ==============================================================================

import { DailyTimetable } from '@xyratech/shared-types/portal';
import {
  CentralTimetableEntry,
  HodTimetableReviewRecord,
  PeriodSwapRequest,
  SubstituteAssignmentRecord,
  SubstituteCandidateOption,
  TeacherNotificationItem,
  TeacherSelfAttendanceRecord,
  TeacherTimetableSlot,
  TimetableConflictItem,
  TimetableDay,
  TimetablePeriodDefinition,
  TimetableStructureConfig,
  TimetableSubjectAllocation,
  TimetableVersion,
} from '@xyratech/shared-types/staff';
import { InternalStudentRecord } from './portalDataset';
import { CLASS_SECTION_CONFIGS, getStudentClassSectionId, InternalStaffAccount } from './staffDataset';

const ALL_DAYS: TimetableDay[] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function parseTimeToMinutes(timeStr: string): number {
  const m = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
  if (!m) return 8 * 60 + 15;
  let hh = Number(m[1]);
  const mm = Number(m[2]);
  const mer = m[3].toUpperCase();
  if (mer === 'PM' && hh !== 12) hh += 12;
  if (mer === 'AM' && hh === 12) hh = 0;
  return hh * 60 + mm;
}

function formatMinutesToTime(totalMinutes: number): string {
  const minsInDay = ((totalMinutes % (24 * 60)) + 24 * 60) % (24 * 60);
  const hh24 = Math.floor(minsInDay / 60);
  const mm = minsInDay % 60;
  const mer = hh24 >= 12 ? 'PM' : 'AM';
  const hh12 = hh24 % 12 === 0 ? 12 : hh24 % 12;
  return `${String(hh12).padStart(2, '0')}:${String(mm).padStart(2, '0')} ${mer}`;
}

export function rebuildPeriodDefinitions(
  cfg: Omit<TimetableStructureConfig, 'periodDefinitions'>
): TimetablePeriodDefinition[] {
  const defs: TimetablePeriodDefinition[] = [];
  const assemblyStart = parseTimeToMinutes(cfg.assemblyTime || '08:00 AM');
  const firstPeriodStart = parseTimeToMinutes(cfg.schoolOpenTime || '08:15 AM');

  if (assemblyStart < firstPeriodStart) {
    defs.push({
      periodNumber: 0,
      startTime: formatMinutesToTime(assemblyStart),
      endTime: formatMinutesToTime(firstPeriodStart),
      kind: 'Assembly',
      label: 'Morning Assembly',
    });
  }

  let cursor = firstPeriodStart;
  for (let p = 1; p <= cfg.periodsPerDay; p++) {
    const end = cursor + cfg.periodDurationMinutes;
    defs.push({
      periodNumber: p,
      startTime: formatMinutesToTime(cursor),
      endTime: formatMinutesToTime(end),
      kind: 'Teaching',
      label: `Period ${p}`,
    });
    cursor = end;

    if (p === cfg.shortBreakAfterPeriod && cfg.shortBreakDurationMinutes > 0) {
      const breakEnd = cursor + cfg.shortBreakDurationMinutes;
      defs.push({
        periodNumber: p + 0.1,
        startTime: formatMinutesToTime(cursor),
        endTime: formatMinutesToTime(breakEnd),
        kind: 'Short Break',
        label: cfg.shortBreakLabel || 'Short Break',
      });
      cursor = breakEnd;
    }

    if (p === cfg.lunchBreakAfterPeriod && cfg.lunchBreakDurationMinutes > 0) {
      const lunchEnd = cursor + cfg.lunchBreakDurationMinutes;
      defs.push({
        periodNumber: p + 0.2,
        startTime: formatMinutesToTime(cursor),
        endTime: formatMinutesToTime(lunchEnd),
        kind: 'Lunch Break',
        label: cfg.lunchBreakLabel || 'Lunch Break',
      });
      cursor = lunchEnd;
    }
  }

  return defs;
}

export function createDefaultTimetableStructure(
  academicYearId = 'AY-2026-27',
  academicYearLabel = '2026–2027'
): TimetableStructureConfig {
  const base: Omit<TimetableStructureConfig, 'periodDefinitions'> = {
    academicYearId,
    academicYearLabel,
    workingDays: [...ALL_DAYS],
    saturdayMode: 'Half Day',
    schoolOpenTime: '08:15 AM',
    schoolCloseTime: '02:00 PM',
    periodDurationMinutes: 45,
    periodsPerDay: 6,
    saturdayPeriods: 4,
    assemblyTime: '08:00 AM',
    shortBreakLabel: 'Morning Recess',
    shortBreakAfterPeriod: 2,
    shortBreakDurationMinutes: 20,
    lunchBreakLabel: 'Lunch Break',
    lunchBreakAfterPeriod: 4,
    lunchBreakDurationMinutes: 35,
    specialPeriodLabel: 'Homeroom & Co-Curricular',
    rooms: ['Rm 204', 'Rm 206', 'Rm 108', 'Rm 112', 'Rm 301', 'Rm 302'],
    labs: ['Sci Lab 1', 'Sci Lab 2', 'Math Lab', 'Computer Lab'],
  };
  return {
    ...base,
    periodDefinitions: rebuildPeriodDefinitions(base),
  };
}

export function getMaxPeriodsForDay(
  structure: TimetableStructureConfig,
  day: TimetableDay
): number {
  if (!structure.workingDays.includes(day)) return 0;
  if (day === 'Saturday') {
    if (structure.saturdayMode === 'Off') return 0;
    return Math.min(structure.periodsPerDay, Math.max(0, structure.saturdayPeriods));
  }
  return structure.periodsPerDay;
}

export function getPeriodTimes(
  structure: TimetableStructureConfig,
  periodNumber: number
): { startTime: string; endTime: string } {
  const found = structure.periodDefinitions.find(
    (p) => p.kind === 'Teaching' && p.periodNumber === periodNumber
  );
  if (found) return { startTime: found.startTime, endTime: found.endTime };
  return { startTime: '08:15 AM', endTime: '09:00 AM' };
}

export function createInitialTimetableAllocations(
  schoolId = 'SCH-XYRA-01',
  academicYearId = 'AY-2026-27'
): TimetableSubjectAllocation[] {
  return [
    // Grade 8 - A (Class Teacher: Mrs. Priya Sharma, Room: Rm 204)
    {
      id: 'alloc-8a-mat',
      schoolId,
      academicYearId,
      classSectionId: '8-A',
      classLabel: 'Grade 8 – A',
      department: 'Mathematics',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      teacherEmployeeId: 'EMP-TCH-104',
      teacherName: 'Mrs. Priya Sharma',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 1,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 204',
      labRoom: 'Math Lab',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-8a-sci',
      schoolId,
      academicYearId,
      classSectionId: '8-A',
      classLabel: 'Grade 8 – A',
      department: 'Science',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      teacherEmployeeId: 'EMP-TCH-112',
      teacherName: 'Dr. Vikram Joshi',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 2,
      requiresDoublePeriod: true,
      requiresLab: true,
      preferredRoom: 'Rm 204',
      labRoom: 'Sci Lab 2',
      maxTeacherWeeklyPeriods: 22,
    },
    {
      id: 'alloc-8a-eng',
      schoolId,
      academicYearId,
      classSectionId: '8-A',
      classLabel: 'Grade 8 – A',
      department: 'English & Humanities',
      subjectCode: 'ENG-801',
      subjectName: 'English Literature',
      teacherEmployeeId: 'EMP-TCH-119',
      teacherName: 'Ms. Ananya Sen',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 204',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-8a-hin',
      schoolId,
      academicYearId,
      classSectionId: '8-A',
      classLabel: 'Grade 8 – A',
      department: 'Languages',
      subjectCode: 'HIN-805',
      subjectName: 'Hindi & Language Studies',
      teacherEmployeeId: 'EMP-TCH-199',
      teacherName: 'Mr. Suresh Menon',
      periodsPerWeek: 5,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 204',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-8a-ldr',
      schoolId,
      academicYearId,
      classSectionId: '8-A',
      classLabel: 'Grade 8 – A',
      department: 'School Administration',
      subjectCode: 'LDR-801',
      subjectName: 'Leadership & Ethics Seminar',
      teacherEmployeeId: 'EMP-PRN-001',
      teacherName: 'Dr. Rajeshwar Rao',
      periodsPerWeek: 2,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 204',
      maxTeacherWeeklyPeriods: 10,
    },
    // Grade 8 - B (Class Teacher: Dr. Vikram Joshi, Room: Rm 206)
    {
      id: 'alloc-8b-mat',
      schoolId,
      academicYearId,
      classSectionId: '8-B',
      classLabel: 'Grade 8 – B',
      department: 'Mathematics',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics',
      teacherEmployeeId: 'EMP-TCH-104',
      teacherName: 'Mrs. Priya Sharma',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 1,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 206',
      labRoom: 'Math Lab',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-8b-sci',
      schoolId,
      academicYearId,
      classSectionId: '8-B',
      classLabel: 'Grade 8 – B',
      department: 'Science',
      subjectCode: 'SCI-803',
      subjectName: 'Integrated Science',
      teacherEmployeeId: 'EMP-TCH-112',
      teacherName: 'Dr. Vikram Joshi',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 2,
      requiresDoublePeriod: true,
      requiresLab: true,
      preferredRoom: 'Rm 206',
      labRoom: 'Sci Lab 1',
      maxTeacherWeeklyPeriods: 22,
    },
    {
      id: 'alloc-8b-eng',
      schoolId,
      academicYearId,
      classSectionId: '8-B',
      classLabel: 'Grade 8 – B',
      department: 'English & Humanities',
      subjectCode: 'ENG-801',
      subjectName: 'English Literature',
      teacherEmployeeId: 'EMP-TCH-119',
      teacherName: 'Ms. Ananya Sen',
      periodsPerWeek: 5,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 206',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-8b-hin',
      schoolId,
      academicYearId,
      classSectionId: '8-B',
      classLabel: 'Grade 8 – B',
      department: 'Languages',
      subjectCode: 'HIN-805',
      subjectName: 'Hindi & Language Studies',
      teacherEmployeeId: 'EMP-TCH-199',
      teacherName: 'Mr. Suresh Menon',
      periodsPerWeek: 5,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 206',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-8b-ldr',
      schoolId,
      academicYearId,
      classSectionId: '8-B',
      classLabel: 'Grade 8 – B',
      department: 'School Administration',
      subjectCode: 'LDR-801',
      subjectName: 'Leadership & Ethics Seminar',
      teacherEmployeeId: 'EMP-PRN-001',
      teacherName: 'Dr. Rajeshwar Rao',
      periodsPerWeek: 2,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 206',
      maxTeacherWeeklyPeriods: 10,
    },
    // Grade 7 - C (Class Teacher: Dr. Rajeshwar Rao, Room: Rm 112)
    {
      id: 'alloc-7c-sci',
      schoolId,
      academicYearId,
      classSectionId: '7-C',
      classLabel: 'Grade 7 – C',
      department: 'Science',
      subjectCode: 'SCI-703',
      subjectName: 'Middle School Science',
      teacherEmployeeId: 'EMP-TCH-125',
      teacherName: 'Ms. Kavitha Rao',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 2,
      requiresDoublePeriod: false,
      requiresLab: true,
      preferredRoom: 'Rm 112',
      labRoom: 'Sci Lab 2',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-7c-mat',
      schoolId,
      academicYearId,
      classSectionId: '7-C',
      classLabel: 'Grade 7 – C',
      department: 'Mathematics',
      subjectCode: 'MAT-802',
      subjectName: 'Mathematics Foundation',
      teacherEmployeeId: 'EMP-TCH-104',
      teacherName: 'Mrs. Priya Sharma',
      periodsPerWeek: 5,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 112',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-7c-eng',
      schoolId,
      academicYearId,
      classSectionId: '7-C',
      classLabel: 'Grade 7 – C',
      department: 'English & Humanities',
      subjectCode: 'ENG-801',
      subjectName: 'English Literature',
      teacherEmployeeId: 'EMP-TCH-119',
      teacherName: 'Ms. Ananya Sen',
      periodsPerWeek: 5,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 112',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-7c-ldr',
      schoolId,
      academicYearId,
      classSectionId: '7-C',
      classLabel: 'Grade 7 – C',
      department: 'School Administration',
      subjectCode: 'LDR-801',
      subjectName: 'Homeroom & Leadership',
      teacherEmployeeId: 'EMP-PRN-001',
      teacherName: 'Dr. Rajeshwar Rao',
      periodsPerWeek: 4,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 112',
      maxTeacherWeeklyPeriods: 10,
    },
    // Grade 5 - B (Room: Rm 108)
    {
      id: 'alloc-5b-evs',
      schoolId,
      academicYearId,
      classSectionId: '5-B',
      classLabel: 'Grade 5 – B',
      department: 'Science',
      subjectCode: 'EVS-503',
      subjectName: 'Environmental Science',
      teacherEmployeeId: 'EMP-TCH-125',
      teacherName: 'Ms. Kavitha Rao',
      periodsPerWeek: 6,
      practicalPeriodsPerWeek: 1,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 108',
      labRoom: 'Sci Lab 1',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-5b-hin',
      schoolId,
      academicYearId,
      classSectionId: '5-B',
      classLabel: 'Grade 5 – B',
      department: 'Languages',
      subjectCode: 'HIN-805',
      subjectName: 'Hindi Foundations',
      teacherEmployeeId: 'EMP-TCH-199',
      teacherName: 'Mr. Suresh Menon',
      periodsPerWeek: 5,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 108',
      maxTeacherWeeklyPeriods: 24,
    },
    {
      id: 'alloc-5b-mat',
      schoolId,
      academicYearId,
      classSectionId: '5-B',
      classLabel: 'Grade 5 – B',
      department: 'Mathematics',
      subjectCode: 'MAT-802',
      subjectName: 'Elementary Mathematics',
      teacherEmployeeId: 'EMP-TCH-104',
      teacherName: 'Mrs. Priya Sharma',
      periodsPerWeek: 4,
      practicalPeriodsPerWeek: 0,
      requiresDoublePeriod: false,
      requiresLab: false,
      preferredRoom: 'Rm 108',
      maxTeacherWeeklyPeriods: 24,
    },
  ];
}

export function validateImpossibleConstraints(
  structure: TimetableStructureConfig,
  allocations: TimetableSubjectAllocation[]
): TimetableConflictItem[] {
  const issues: TimetableConflictItem[] = [];
  const totalSlotsPerWeek = structure.workingDays.reduce(
    (sum, day) => sum + getMaxPeriodsForDay(structure, day),
    0
  );

  // 1. Class capacity check
  const byClass = new Map<string, TimetableSubjectAllocation[]>();
  for (const a of allocations) {
    const arr = byClass.get(a.classSectionId) || [];
    arr.push(a);
    byClass.set(a.classSectionId, arr);
  }
  for (const [cls, list] of byClass.entries()) {
    const required = list.reduce((s, a) => s + a.periodsPerWeek, 0);
    if (required > totalSlotsPerWeek) {
      issues.push({
        id: `imp-cls-${cls}`,
        severity: 'Error',
        conflictType: 'IMPOSSIBLE_CONSTRAINT',
        targetLabel: cls,
        description: `Impossible constraint: Class ${cls} requires ${required} periods/week, exceeding maximum ${totalSlotsPerWeek} available periods under current working days/timings.`,
      });
    }
  }

  // 2. Teacher capacity & availability check
  const byTeacher = new Map<string, TimetableSubjectAllocation[]>();
  for (const a of allocations) {
    const arr = byTeacher.get(a.teacherEmployeeId) || [];
    arr.push(a);
    byTeacher.set(a.teacherEmployeeId, arr);
  }
  for (const [empId, list] of byTeacher.entries()) {
    const required = list.reduce((s, a) => s + a.periodsPerWeek, 0);
    const teacherName = list[0]?.teacherName || empId;
    const blockedCount = list[0]?.teacherUnavailableSlots?.length || 0;
    const effectiveMaxSlots = Math.max(0, totalSlotsPerWeek - blockedCount);
    const maxCap = Math.min(...list.map((a) => a.maxTeacherWeeklyPeriods || 30));

    if (required > effectiveMaxSlots) {
      issues.push({
        id: `imp-tch-slots-${empId}`,
        severity: 'Error',
        conflictType: 'IMPOSSIBLE_CONSTRAINT',
        targetLabel: teacherName,
        department: list[0]?.department,
        description: `Impossible constraint: ${teacherName} is assigned ${required} periods/week across classes, exceeding ${effectiveMaxSlots} available unblocked slots.`,
      });
    } else if (required > maxCap) {
      issues.push({
        id: `imp-tch-load-${empId}`,
        severity: 'Error',
        conflictType: 'WORKLOAD_EXCEEDED',
        targetLabel: teacherName,
        department: list[0]?.department,
        description: `Workload violation: ${teacherName} allocated ${required} periods/week (configured weekly cap: ${maxCap}).`,
      });
    }
  }

  // 3. Double period feasibility check
  if (structure.periodsPerDay < 2) {
    for (const a of allocations.filter((x) => x.requiresDoublePeriod)) {
      issues.push({
        id: `imp-dbl-${a.id}`,
        severity: 'Error',
        conflictType: 'IMPOSSIBLE_CONSTRAINT',
        targetLabel: `${a.classSectionId} ${a.subjectName}`,
        department: a.department,
        description: `Impossible constraint: ${a.subjectName} requires a double period, but periods per day is below 2.`,
      });
    }
  }

  return issues;
}

export function detectTimetableConflicts(
  structure: TimetableStructureConfig,
  allocations: TimetableSubjectAllocation[],
  entries: CentralTimetableEntry[]
): TimetableConflictItem[] {
  const conflicts: TimetableConflictItem[] = [];

  // Map (day-period) collisions across teachers, classes, rooms
  const bySlot = new Map<string, CentralTimetableEntry[]>();
  for (const e of entries) {
    const k = `${e.day}::${e.periodNumber}`;
    const arr = bySlot.get(k) || [];
    arr.push(e);
    bySlot.set(k, arr);
  }

  for (const [k, slotEntries] of bySlot.entries()) {
    const [day, periodStr] = k.split('::') as [TimetableDay, string];
    const periodNumber = Number(periodStr);

    // Teacher collision
    const teacherMap = new Map<string, CentralTimetableEntry[]>();
    const classMap = new Map<string, CentralTimetableEntry[]>();
    const roomMap = new Map<string, CentralTimetableEntry[]>();

    for (const e of slotEntries) {
      const tArr = teacherMap.get(e.teacherEmployeeId) || [];
      tArr.push(e);
      teacherMap.set(e.teacherEmployeeId, tArr);

      const cArr = classMap.get(e.classSectionId) || [];
      cArr.push(e);
      classMap.set(e.classSectionId, cArr);

      const rArr = roomMap.get(e.room) || [];
      rArr.push(e);
      roomMap.set(e.room, rArr);
    }

    for (const [, list] of teacherMap.entries()) {
      if (list.length > 1) {
        conflicts.push({
          id: `conf-tch-${day}-${periodNumber}-${list[0].teacherEmployeeId}`,
          severity: 'Error',
          conflictType: 'TEACHER_DOUBLE_BOOKING',
          day,
          periodNumber,
          targetLabel: list[0].teacherName,
          department: list[0].department,
          description: `${list[0].teacherName} is double-booked on ${day} Period ${periodNumber} (${list.map((x) => `${x.classSectionId} ${x.subjectCode}`).join(' vs ')}).`,
        });
      }
    }

    for (const [, list] of classMap.entries()) {
      if (list.length > 1) {
        conflicts.push({
          id: `conf-cls-${day}-${periodNumber}-${list[0].classSectionId}`,
          severity: 'Error',
          conflictType: 'CLASS_DOUBLE_BOOKING',
          day,
          periodNumber,
          targetLabel: list[0].classSectionId,
          department: list[0].department,
          description: `Class ${list[0].classSectionId} has multiple subjects scheduled on ${day} Period ${periodNumber} (${list.map((x) => x.subjectName).join(' & ')}).`,
        });
      }
    }

    for (const [, list] of roomMap.entries()) {
      if (list.length > 1) {
        const isLab = structure.labs.includes(list[0].room);
        conflicts.push({
          id: `conf-rm-${day}-${periodNumber}-${list[0].room}`,
          severity: 'Error',
          conflictType: isLab ? 'LAB_CONTENTION' : 'ROOM_DOUBLE_BOOKING',
          day,
          periodNumber,
          targetLabel: list[0].room,
          department: list[0].department,
          description: `${isLab ? 'Laboratory' : 'Room'} ${list[0].room} double-booked on ${day} Period ${periodNumber} (${list.map((x) => x.classSectionId).join(' vs ')}).`,
        });
      }
    }
  }

  // Teacher Unavailability check
  const allocByTeacher = new Map<string, TimetableSubjectAllocation>();
  for (const a of allocations) {
    if (a.teacherUnavailableSlots?.length) {
      allocByTeacher.set(a.teacherEmployeeId, a);
    }
  }
  for (const e of entries) {
    const a = allocByTeacher.get(e.teacherEmployeeId);
    if (a?.teacherUnavailableSlots?.some((u) => u.day === e.day && u.periodNumber === e.periodNumber)) {
      conflicts.push({
        id: `conf-unavail-${e.id}`,
        severity: 'Error',
        conflictType: 'UNAVAILABILITY_VIOLATION',
        day: e.day,
        periodNumber: e.periodNumber,
        targetLabel: e.teacherName,
        department: e.department,
        description: `${e.teacherName} marked unavailable on ${e.day} Period ${e.periodNumber} (assigned to ${e.classSectionId}).`,
      });
    }
  }

  // Allocation Count vs Scheduled + Workload Caps
  const scheduledCountByAlloc = new Map<string, number>();
  const weeklyByTeacher = new Map<string, number>();
  for (const e of entries) {
    const k = `${e.classSectionId}::${e.subjectCode}`;
    scheduledCountByAlloc.set(k, (scheduledCountByAlloc.get(k) || 0) + 1);
    weeklyByTeacher.set(e.teacherEmployeeId, (weeklyByTeacher.get(e.teacherEmployeeId) || 0) + 1);
  }

  for (const a of allocations) {
    const count = scheduledCountByAlloc.get(`${a.classSectionId}::${a.subjectCode}`) || 0;
    if (count !== a.periodsPerWeek) {
      conflicts.push({
        id: `conf-mis-${a.id}`,
        severity: count === 0 ? 'Error' : 'Warning',
        conflictType: 'WEEKLY_ALLOCATION_MISMATCH',
        targetLabel: `${a.classSectionId} ${a.subjectName}`,
        department: a.department,
        description: `${a.classSectionId} ${a.subjectName} has ${count}/${a.periodsPerWeek} required weekly periods scheduled.`,
      });
    }
  }

  const seenTeacherCap = new Set<string>();
  for (const a of allocations) {
    if (seenTeacherCap.has(a.teacherEmployeeId)) continue;
    seenTeacherCap.add(a.teacherEmployeeId);
    const total = weeklyByTeacher.get(a.teacherEmployeeId) || 0;
    if (total > a.maxTeacherWeeklyPeriods) {
      conflicts.push({
        id: `conf-cap-${a.teacherEmployeeId}`,
        severity: 'Warning',
        conflictType: 'WORKLOAD_EXCEEDED',
        targetLabel: a.teacherName,
        department: a.department,
        description: `${a.teacherName} exceeds maximum workload (${total}/${a.maxTeacherWeeklyPeriods} periods/week).`,
      });
    }
  }

  return conflicts;
}

export function autoGenerateTimetableEntries(params: {
  structure: TimetableStructureConfig;
  allocations: TimetableSubjectAllocation[];
  existingEntries?: CentralTimetableEntry[];
  preserveLocked?: boolean;
}): {
  possible: boolean;
  entries: CentralTimetableEntry[];
  conflicts: TimetableConflictItem[];
  impossibleReasons: string[];
} {
  const { structure, allocations, existingEntries = [], preserveLocked = false } = params;
  const impossible = validateImpossibleConstraints(structure, allocations);
  const lockedEntries = preserveLocked ? existingEntries.filter((e) => e.isLocked) : [];

  if (impossible.length > 0) {
    const conflicts = [...impossible, ...detectTimetableConflicts(structure, allocations, lockedEntries)];
    return {
      possible: false,
      entries: lockedEntries,
      conflicts,
      impossibleReasons: impossible.map((i) => i.description),
    };
  }

  const entries: CentralTimetableEntry[] = [...lockedEntries];
  const classBusy = new Set<string>(lockedEntries.map((e) => `${e.classSectionId}::${e.day}::${e.periodNumber}`));
  const teacherBusy = new Set<string>(lockedEntries.map((e) => `${e.teacherEmployeeId}::${e.day}::${e.periodNumber}`));
  const roomBusy = new Set<string>(lockedEntries.map((e) => `${e.room}::${e.day}::${e.periodNumber}`));

  // Track daily counts for even spread across workingDays
  const subjDayCount = new Map<string, number>();
  const remainingByAlloc = new Map<string, number>();
  const practicalRemainingByAlloc = new Map<string, number>();

  for (const e of lockedEntries) {
    const sk = `${e.classSectionId}::${e.subjectCode}::${e.day}`;
    subjDayCount.set(sk, (subjDayCount.get(sk) || 0) + 1);
  }
  for (const a of allocations) {
    const already = lockedEntries.filter(
      (e) => e.classSectionId === a.classSectionId && e.subjectCode === a.subjectCode
    ).length;
    remainingByAlloc.set(a.id, Math.max(0, a.periodsPerWeek - already));
    const alreadyPract = lockedEntries.filter(
      (e) => e.classSectionId === a.classSectionId && e.subjectCode === a.subjectCode && e.isPractical
    ).length;
    practicalRemainingByAlloc.set(a.id, Math.max(0, a.practicalPeriodsPerWeek - alreadyPract));
  }

  const isTeacherUnavailable = (a: TimetableSubjectAllocation, day: TimetableDay, period: number) =>
    Boolean(a.teacherUnavailableSlots?.some((u) => u.day === day && u.periodNumber === period));

  const chooseRoom = (a: TimetableSubjectAllocation, day: TimetableDay, period: number, usePractical: boolean): string | null => {
    const candidates = usePractical && a.labRoom
      ? [a.labRoom, ...structure.labs, a.preferredRoom]
      : [a.preferredRoom, ...structure.rooms];
    for (const rm of candidates) {
      if (!roomBusy.has(`${rm}::${day}::${period}`)) return rm;
    }
    return null;
  };

  const placeSlot = (
    a: TimetableSubjectAllocation,
    day: TimetableDay,
    periodNumber: number,
    room: string,
    isPractical: boolean,
    isDoublePeriod = false,
    isDoubleContinuation = false
  ) => {
    const times = getPeriodTimes(structure, periodNumber);
    entries.push({
      id: `ct-${a.classSectionId}-${a.subjectCode}-${day}-p${periodNumber}-${entries.length}`,
      day,
      periodNumber,
      startTime: times.startTime,
      endTime: times.endTime,
      classSectionId: a.classSectionId,
      classLabel: a.classLabel,
      subjectCode: a.subjectCode,
      subjectName: isPractical ? `${a.subjectName} Practical` : a.subjectName,
      department: a.department,
      teacherEmployeeId: a.teacherEmployeeId,
      teacherName: a.teacherName,
      room,
      isPractical,
      isDoublePeriod,
      isDoublePeriodContinuation: isDoubleContinuation,
      isLocked: false,
    });
    classBusy.add(`${a.classSectionId}::${day}::${periodNumber}`);
    teacherBusy.add(`${a.teacherEmployeeId}::${day}::${periodNumber}`);
    roomBusy.add(`${room}::${day}::${periodNumber}`);
    const sk = `${a.classSectionId}::${a.subjectCode}::${day}`;
    subjDayCount.set(sk, (subjDayCount.get(sk) || 0) + 1);
  };

  // Phase 1: Schedule constrained allocations (double periods + labs + higher periods/wk) first
  const ordered = [...allocations].sort((a, b) => {
    const scoreA = (a.requiresDoublePeriod ? 100 : 0) + (a.requiresLab ? 50 : 0) + a.periodsPerWeek;
    const scoreB = (b.requiresDoublePeriod ? 100 : 0) + (b.requiresLab ? 50 : 0) + b.periodsPerWeek;
    return scoreB - scoreA;
  });

  // Step 1A: Place double periods where requested
  for (const a of ordered) {
    let rem = remainingByAlloc.get(a.id) || 0;
    if (!a.requiresDoublePeriod || rem < 2) continue;
    const alreadyHasDouble = lockedEntries.some(
      (e) => e.classSectionId === a.classSectionId && e.subjectCode === a.subjectCode && e.isDoublePeriod
    );
    if (alreadyHasDouble) continue;

    let placedDouble = false;
    for (const day of structure.workingDays) {
      if (placedDouble) break;
      const maxP = getMaxPeriodsForDay(structure, day);
      for (let p = 1; p < maxP; p++) {
        // Do not span double period across short or lunch break boundaries
        if (p === structure.shortBreakAfterPeriod || p === structure.lunchBreakAfterPeriod) continue;
        if (
          classBusy.has(`${a.classSectionId}::${day}::${p}`) ||
          classBusy.has(`${a.classSectionId}::${day}::${p + 1}`) ||
          teacherBusy.has(`${a.teacherEmployeeId}::${day}::${p}`) ||
          teacherBusy.has(`${a.teacherEmployeeId}::${day}::${p + 1}`) ||
          isTeacherUnavailable(a, day, p) ||
          isTeacherUnavailable(a, day, p + 1)
        ) {
          continue;
        }
        const pract = (practicalRemainingByAlloc.get(a.id) || 0) >= 2 || a.requiresLab;
        const rm1 = chooseRoom(a, day, p, pract);
        if (!rm1 || roomBusy.has(`${rm1}::${day}::${p + 1}`)) continue;
        placeSlot(a, day, p, rm1, pract, true, false);
        placeSlot(a, day, p + 1, rm1, pract, true, true);
        rem -= 2;
        remainingByAlloc.set(a.id, rem);
        if (pract) {
          practicalRemainingByAlloc.set(a.id, Math.max(0, (practicalRemainingByAlloc.get(a.id) || 0) - 2));
        }
        placedDouble = true;
        break;
      }
    }
  }

  // Step 1B: Round-robin spread of remaining single periods across workingDays (max 1/day pass then fallback)
  for (let pass = 0; pass < 3; pass++) {
    let madeProgress = true;
    while (madeProgress) {
      madeProgress = false;
      for (const a of ordered) {
        const rem = remainingByAlloc.get(a.id) || 0;
        if (rem <= 0) continue;

        const maxAllowedSameDay = pass === 0 ? 1 : pass === 1 ? 2 : 6;
        // Pick the best day (fewest occurrences of this subject, and fewest total periods for the teacher that day)
        const candidateSlots: Array<{
          day: TimetableDay;
          period: number;
          room: string;
          pract: boolean;
          score: number;
        }> = [];

        const practRem = practicalRemainingByAlloc.get(a.id) || 0;
        const usePract = practRem > 0;

        for (const day of structure.workingDays) {
          const sameDayCount = subjDayCount.get(`${a.classSectionId}::${a.subjectCode}::${day}`) || 0;
          if (sameDayCount >= maxAllowedSameDay) continue;
          const maxP = getMaxPeriodsForDay(structure, day);
          for (let p = 1; p <= maxP; p++) {
            if (
              classBusy.has(`${a.classSectionId}::${day}::${p}`) ||
              teacherBusy.has(`${a.teacherEmployeeId}::${day}::${p}`) ||
              isTeacherUnavailable(a, day, p)
            ) {
              continue;
            }
            const rm = chooseRoom(a, day, p, usePract);
            if (!rm) continue;
            const classDayTotal = entries.filter(
              (e) => e.classSectionId === a.classSectionId && e.day === day
            ).length;
            const teacherDayTotal = entries.filter(
              (e) => e.teacherEmployeeId === a.teacherEmployeeId && e.day === day
            ).length;
            const score = sameDayCount * 100 + classDayTotal * 4 + teacherDayTotal * 2 + p;
            candidateSlots.push({ day, period: p, room: rm, pract: usePract, score });
          }
        }

        if (candidateSlots.length > 0) {
          candidateSlots.sort((x, y) => x.score - y.score);
          const pick = candidateSlots[0];
          placeSlot(a, pick.day, pick.period, pick.room, pick.pract, false, false);
          remainingByAlloc.set(a.id, rem - 1);
          if (pick.pract) {
            practicalRemainingByAlloc.set(a.id, Math.max(0, practRem - 1));
          }
          madeProgress = true;
        }
      }
    }
  }

  const conflicts = detectTimetableConflicts(structure, allocations, entries);
  return {
    possible: !conflicts.some((c) => c.conflictType === 'IMPOSSIBLE_CONSTRAINT'),
    entries,
    conflicts,
    impossibleReasons: [],
  };
}

export function projectTeacherTimetablesFromVersion(
  version: TimetableVersion,
  staffAccounts: InternalStaffAccount[],
  substitutes: SubstituteAssignmentRecord[] = []
): Record<string, TeacherTimetableSlot[]> {
  const result: Record<string, TeacherTimetableSlot[]> = {};
  const teachingAccounts = staffAccounts.filter(
    (a) =>
      a.user.schoolId === version.schoolId &&
      (a.user.role === 'TEACHER' ||
        a.user.role === 'HOD' ||
        (a.user.role === 'PRINCIPAL' &&
          (a.user.assignedSubjectCodes.length > 0 || Boolean(a.user.classTeacherOf))))
  );

  for (const acc of teachingAccounts) {
    const empId = acc.user.employeeId;
    const slots: TeacherTimetableSlot[] = [];

    for (const day of version.structure.workingDays) {
      const maxP = getMaxPeriodsForDay(version.structure, day);
      for (let p = 1; p <= maxP; p++) {
        const times = getPeriodTimes(version.structure, p);
        const ownEntry = version.entries.find(
          (e) => e.teacherEmployeeId === empId && e.day === day && e.periodNumber === p
        );
        const subCoveringMe = ownEntry
          ? substitutes.find(
              (s) =>
                s.schoolId === version.schoolId &&
                s.status === 'Active' &&
                s.absentTeacherEmployeeId === empId &&
                s.day === day &&
                s.periodNumber === p &&
                s.classSectionId === ownEntry.classSectionId
            )
          : undefined;
        const subAssignedToMe = substitutes.find(
          (s) =>
            s.schoolId === version.schoolId &&
            s.status === 'Active' &&
            s.substituteTeacherEmployeeId === empId &&
            s.day === day &&
            s.periodNumber === p
        );

        const defaultStatus: TeacherTimetableSlot['status'] =
          day === 'Friday'
            ? p <= 2
              ? 'Completed'
              : p === 4
                ? 'Current'
                : 'Upcoming'
            : 'Upcoming';

        if (subAssignedToMe) {
          slots.push({
            id: `sub-${empId}-${day}-p${p}`,
            day,
            periodNumber: p,
            startTime: times.startTime,
            endTime: times.endTime,
            isFreePeriod: false,
            subjectName: `[SUB] ${subAssignedToMe.subjectName}`,
            subjectCode: subAssignedToMe.subjectCode,
            classSectionId: subAssignedToMe.classSectionId,
            classLabel: subAssignedToMe.classLabel,
            room: subAssignedToMe.room,
            status: defaultStatus,
            isSubstitute: true,
            substituteForTeacherName: subAssignedToMe.absentTeacherName,
          });
        } else if (ownEntry) {
          slots.push({
            id: ownEntry.id,
            day,
            periodNumber: p,
            startTime: ownEntry.startTime,
            endTime: ownEntry.endTime,
            isFreePeriod: false,
            subjectName: ownEntry.subjectName,
            subjectCode: ownEntry.subjectCode,
            classSectionId: ownEntry.classSectionId,
            classLabel: ownEntry.classLabel,
            room: ownEntry.room,
            status: defaultStatus,
            isDoublePeriod: ownEntry.isDoublePeriod,
            isTemporaryOverride: ownEntry.isTemporaryOverride,
            coveredBySubstituteName: subCoveringMe?.substituteTeacherName,
          });
        } else {
          slots.push({
            id: `free-${empId}-${day}-p${p}`,
            day,
            periodNumber: p,
            startTime: times.startTime,
            endTime: times.endTime,
            isFreePeriod: true,
            status: 'Free',
          });
        }
      }
    }

    result[empId] = slots;
  }

  return result;
}

export function projectStudentTimetableForClass(
  version: TimetableVersion,
  classSectionId: string,
  substitutes: SubstituteAssignmentRecord[] = []
): DailyTimetable[] {
  return version.structure.workingDays.map((day) => {
    const maxP = getMaxPeriodsForDay(version.structure, day);
    const periods: DailyTimetable['periods'] = [];
    for (let p = 1; p <= maxP; p++) {
      const e = version.entries.find(
        (x) => x.classSectionId === classSectionId && x.day === day && x.periodNumber === p
      );
      if (!e) continue;
      const sub = substitutes.find(
        (s) =>
          s.schoolId === version.schoolId &&
          s.status === 'Active' &&
          s.classSectionId === classSectionId &&
          s.day === day &&
          s.periodNumber === p
      );
      periods.push({
        periodNumber: p,
        startTime: e.startTime,
        endTime: e.endTime,
        subjectName: e.subjectName,
        subjectCode: e.subjectCode,
        teacherName: sub ? `${sub.substituteTeacherName} (Sub)` : e.teacherName,
        room: e.room,
      });
    }
    return { day, periods };
  });
}

export function syncPublishedTimetableToPortals(params: {
  version: TimetableVersion;
  staffAccounts: InternalStaffAccount[];
  students: Record<string, InternalStudentRecord>;
  teacherTimetables: Record<string, TeacherTimetableSlot[]>;
  substitutes: SubstituteAssignmentRecord[];
}): void {
  const { version, staffAccounts, students, teacherTimetables, substitutes } = params;
  const projectedTeachers = projectTeacherTimetablesFromVersion(version, staffAccounts, substitutes);
  for (const [empId, slots] of Object.entries(projectedTeachers)) {
    teacherTimetables[empId] = slots;
  }

  const classSectionIds = Array.from(
    new Set([
      ...CLASS_SECTION_CONFIGS.map((c) => c.classSectionId),
      ...version.allocations.map((a) => a.classSectionId),
      ...version.entries.map((e) => e.classSectionId),
    ])
  );
  const byClass = new Map<string, DailyTimetable[]>();
  for (const cs of classSectionIds) {
    byClass.set(cs, projectStudentTimetableForClass(version, cs, substitutes));
  }

  for (const stu of Object.values(students)) {
    if ((stu.schoolId || 'SCH-XYRA-01') !== version.schoolId) continue;
    const csId = getStudentClassSectionId(stu.profile);
    const tt = byClass.get(csId);
    if (tt && tt.some((d) => d.periods.length > 0)) {
      stu.timetable = tt;
    }
  }
}

export function buildHodReviewRecords(
  allocations: TimetableSubjectAllocation[],
  staffAccounts: InternalStaffAccount[],
  schoolId: string
): HodTimetableReviewRecord[] {
  const departments = Array.from(new Set(allocations.map((a) => a.department)));
  return departments.map((dept) => {
    const hod = staffAccounts.find(
      (a) =>
        a.user.schoolId === schoolId &&
        a.user.role === 'HOD' &&
        (a.user.managedDepartment || a.user.department).toLowerCase() === dept.toLowerCase()
    );
    return {
      id: `rev-${dept.toLowerCase().replace(/[^a-z0-9]/g, '-')}`,
      department: dept,
      hodEmployeeId: hod?.user.employeeId || 'EMP-PRN-001',
      hodName: hod?.user.fullName || `${dept} Lead (Principal Oversight)`,
      decision: 'Pending',
    };
  });
}

export function findSubstituteCandidates(params: {
  version: TimetableVersion;
  staffAccounts: InternalStaffAccount[];
  selfAttendance: TeacherSelfAttendanceRecord[];
  absentTeacherEmployeeId: string;
  day: TimetableDay;
  periodNumber: number;
  date: string;
  subjectDepartment: string;
}): SubstituteCandidateOption[] {
  const {
    version,
    staffAccounts,
    selfAttendance,
    absentTeacherEmployeeId,
    day,
    periodNumber,
    date,
    subjectDepartment,
  } = params;

  const teachingStaff = staffAccounts.filter(
    (a) =>
      a.user.schoolId === version.schoolId &&
      a.user.accountStatus === 'ACTIVE' &&
      a.user.employeeId !== absentTeacherEmployeeId &&
      (a.user.role === 'TEACHER' || a.user.role === 'HOD')
  );

  return teachingStaff
    .map((acc) => {
      const empId = acc.user.employeeId;
      const busy = version.entries.some(
        (e) => e.teacherEmployeeId === empId && e.day === day && e.periodNumber === periodNumber
      );
      const att = selfAttendance.find((r) => r.employeeId === empId && r.date === date);
      const isAbsentOnDate = att?.status === 'ABSENT' || att?.status === 'LEAVE';
      const weeklyLoad = version.entries.filter((e) => e.teacherEmployeeId === empId).length;
      const sameDepartment = acc.user.department.toLowerCase() === subjectDepartment.toLowerCase();

      const note = isAbsentOnDate
        ? `Unavailable (${att?.status} on ${date})`
        : busy
          ? `Busy in ${version.entries.find((e) => e.teacherEmployeeId === empId && e.day === day && e.periodNumber === periodNumber)?.classSectionId}`
          : sameDepartment
            ? `Ideal match • Free & same dept (${weeklyLoad} p/wk)`
            : `Available • Free slot (${weeklyLoad} p/wk)`;

      return {
        employeeId: empId,
        fullName: acc.user.fullName,
        department: acc.user.department,
        designation: acc.user.designation,
        weeklyLoad,
        sameDepartment,
        isFreeAtSlot: !busy && !isAbsentOnDate,
        isAbsentOnDate,
        recommendationNote: note,
      };
    })
    .sort((a, b) => {
      if (a.isFreeAtSlot !== b.isFreeAtSlot) return a.isFreeAtSlot ? -1 : 1;
      if (a.sameDepartment !== b.sameDepartment) return a.sameDepartment ? -1 : 1;
      return a.weeklyLoad - b.weeklyLoad;
    });
}

export function checkSwapRequestConflicts(params: {
  version: TimetableVersion;
  requesterEmployeeId: string;
  classSectionId: string;
  fromDay: TimetableDay;
  fromPeriod: number;
  targetTeacherEmployeeId: string;
  targetDay: TimetableDay;
  targetPeriod: number;
}): { hasConflict: boolean; conflictSummary?: string } {
  const {
    version,
    requesterEmployeeId,
    classSectionId,
    fromDay,
    fromPeriod,
    targetTeacherEmployeeId,
    targetDay,
    targetPeriod,
  } = params;

  const fromEntry = version.entries.find(
    (e) =>
      e.classSectionId === classSectionId &&
      e.teacherEmployeeId === requesterEmployeeId &&
      e.day === fromDay &&
      e.periodNumber === fromPeriod
  );
  if (!fromEntry) {
    return {
      hasConflict: true,
      conflictSummary: `No slot found for you in ${classSectionId} on ${fromDay} Period ${fromPeriod}.`,
    };
  }

  const targetEntry = version.entries.find(
    (e) =>
      e.classSectionId === classSectionId &&
      e.teacherEmployeeId === targetTeacherEmployeeId &&
      e.day === targetDay &&
      e.periodNumber === targetPeriod
  );
  if (!targetEntry) {
    return {
      hasConflict: true,
      conflictSummary: `Target teacher does not have a matching class slot in ${classSectionId} on ${targetDay} Period ${targetPeriod}.`,
    };
  }

  // After swap: requester teaches (targetDay, targetPeriod) & targetTeacher teaches (fromDay, fromPeriod)
  const requesterBusyAtTarget = version.entries.find(
    (e) =>
      e.id !== targetEntry.id &&
      e.id !== fromEntry.id &&
      e.teacherEmployeeId === requesterEmployeeId &&
      e.day === targetDay &&
      e.periodNumber === targetPeriod
  );
  if (requesterBusyAtTarget) {
    return {
      hasConflict: true,
      conflictSummary: `You are already scheduled with ${requesterBusyAtTarget.classSectionId} on ${targetDay} Period ${targetPeriod}.`,
    };
  }

  const targetBusyAtFrom = version.entries.find(
    (e) =>
      e.id !== targetEntry.id &&
      e.id !== fromEntry.id &&
      e.teacherEmployeeId === targetTeacherEmployeeId &&
      e.day === fromDay &&
      e.periodNumber === fromPeriod
  );
  if (targetBusyAtFrom) {
    return {
      hasConflict: true,
      conflictSummary: `${targetEntry.teacherName} is already teaching ${targetBusyAtFrom.classSectionId} on ${fromDay} Period ${fromPeriod}.`,
    };
  }

  return { hasConflict: false };
}

export function createInitialTimetableData(staffAccounts: InternalStaffAccount[]): {
  versions: TimetableVersion[];
  swapRequests: PeriodSwapRequest[];
  substitutes: SubstituteAssignmentRecord[];
} {
  const structure = createDefaultTimetableStructure('AY-2026-27', '2026–2027');
  const allocations = createInitialTimetableAllocations('SCH-XYRA-01', 'AY-2026-27');
  const generated = autoGenerateTimetableEntries({ structure, allocations });

  const hodReviews = buildHodReviewRecords(allocations, staffAccounts, 'SCH-XYRA-01').map((r) => ({
    ...r,
    decision: 'Verified' as const,
    comments: 'Department subject allocations and weekly teacher workload verified.',
    reviewedAt: '2026-04-02T10:15:00Z',
  }));

  const v1Published: TimetableVersion = {
    id: 'ttv-2026-v1',
    schoolId: 'SCH-XYRA-01',
    academicYearId: 'AY-2026-27',
    academicYearLabel: '2026–2027',
    versionNumber: 1,
    title: 'Term I Master School Timetable (2026–2027)',
    mode: 'Regular',
    status: 'Published',
    createdByEmployeeId: 'EMP-ADM-201',
    createdByName: 'Mrs. Kavitha Nair',
    createdAt: '2026-04-01T09:00:00Z',
    updatedAt: '2026-04-03T11:30:00Z',
    publishedByName: 'Dr. Rajeshwar Rao (Principal)',
    publishedAt: '2026-04-03T11:30:00Z',
    structure,
    allocations,
    entries: generated.entries,
    conflicts: generated.conflicts,
    hodReviews,
    history: [
      {
        timestamp: '2026-04-01T09:00:00Z',
        actorEmployeeId: 'EMP-ADM-201',
        actorName: 'Mrs. Kavitha Nair',
        actorRole: 'ADMINISTRATIVE_STAFF',
        action: 'Created & Auto-Generated Timetable Draft v1',
      },
      {
        timestamp: '2026-04-02T10:15:00Z',
        actorEmployeeId: 'EMP-TCH-112',
        actorName: 'Dr. Vikram Joshi',
        actorRole: 'HOD',
        action: 'Department Review Verified (Science & Core Depts)',
      },
      {
        timestamp: '2026-04-03T11:30:00Z',
        actorEmployeeId: 'EMP-PRN-001',
        actorName: 'Dr. Rajeshwar Rao',
        actorRole: 'PRINCIPAL',
        action: 'Approved & Published Master Timetable v1',
      },
    ],
  };

  // Pick two non-conflicting slots in 8-A for a realistic pending/approved swap sample
  const priya8ASlot = generated.entries.find(
    (e) => e.classSectionId === '8-A' && e.teacherEmployeeId === 'EMP-TCH-104'
  );
  const ananya8ASlot = generated.entries.find(
    (e) =>
      e.classSectionId === '8-A' &&
      e.teacherEmployeeId === 'EMP-TCH-119' &&
      !generated.entries.some(
        (x) => x.teacherEmployeeId === 'EMP-TCH-104' && x.day === e.day && x.periodNumber === e.periodNumber
      ) &&
      (!priya8ASlot ||
        !generated.entries.some(
          (x) => x.teacherEmployeeId === 'EMP-TCH-119' && x.day === priya8ASlot.day && x.periodNumber === priya8ASlot.periodNumber
        ))
  );

  const swapRequests: PeriodSwapRequest[] =
    priya8ASlot && ananya8ASlot
      ? [
          {
            id: 'swap-seed-1',
            schoolId: 'SCH-XYRA-01',
            academicYearId: 'AY-2026-27',
            requesterEmployeeId: priya8ASlot.teacherEmployeeId,
            requesterName: priya8ASlot.teacherName,
            department: 'Mathematics',
            classSectionId: '8-A',
            fromDay: priya8ASlot.day,
            fromPeriod: priya8ASlot.periodNumber,
            fromSubjectCode: priya8ASlot.subjectCode,
            fromSubjectName: priya8ASlot.subjectName,
            targetTeacherEmployeeId: ananya8ASlot.teacherEmployeeId,
            targetTeacherName: ananya8ASlot.teacherName,
            targetDay: ananya8ASlot.day,
            targetPeriod: ananya8ASlot.periodNumber,
            targetSubjectCode: ananya8ASlot.subjectCode,
            targetSubjectName: ananya8ASlot.subjectName,
            reason: 'Math Olympiad diagnostics alignment with morning focus slot.',
            hasConflict: false,
            status: 'Pending',
            createdAt: '2026-11-26T09:10:00Z',
          },
        ]
      : [];

  // Historical completed substitute log so audit/history tab isn't empty
  const fridaySlot = generated.entries.find(
    (e) => e.day === 'Thursday' && e.classSectionId === '5-B'
  );
  const substitutes: SubstituteAssignmentRecord[] = fridaySlot
    ? [
        {
          id: 'sub-seed-1',
          schoolId: 'SCH-XYRA-01',
          academicYearId: 'AY-2026-27',
          date: '2026-11-26',
          day: fridaySlot.day,
          periodNumber: fridaySlot.periodNumber,
          startTime: fridaySlot.startTime,
          endTime: fridaySlot.endTime,
          classSectionId: fridaySlot.classSectionId,
          classLabel: fridaySlot.classLabel,
          subjectCode: fridaySlot.subjectCode,
          subjectName: fridaySlot.subjectName,
          room: fridaySlot.room,
          absentTeacherEmployeeId: fridaySlot.teacherEmployeeId,
          absentTeacherName: fridaySlot.teacherName,
          substituteTeacherEmployeeId: 'EMP-TCH-104',
          substituteTeacherName: 'Mrs. Priya Sharma',
          assignedByName: 'Mrs. Kavitha Nair (Admin Office)',
          reason: 'Department workshop attendance',
          status: 'Completed',
          createdAt: '2026-11-26T07:55:00Z',
        },
      ]
    : [];

  return {
    versions: [v1Published],
    swapRequests,
    substitutes,
  };
}

export function createTimetableNotification(params: {
  title: string;
  message: string;
  recipientEmployeeId?: string;
  targetRoute?: string;
}): TeacherNotificationItem {
  return {
    id: `tt-notif-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    category: 'Timetable',
    title: params.title,
    message: params.message,
    createdAt: new Date().toISOString(),
    isRead: false,
    targetRoute: params.targetRoute || '/staff/teacher/timetable',
    recipientEmployeeId: params.recipientEmployeeId,
  };
}
