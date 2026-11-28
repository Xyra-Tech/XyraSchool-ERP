import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  AddOutlined as AddIcon,
  AutoFixHighOutlined as AutoGenIcon,
  CheckCircleOutline as PublishIcon,
  DeleteOutline as ClearIcon,
  DownloadOutlined as ExportIcon,
  DragIndicatorOutlined as DragIcon,
  EditOutlined as EditIcon,
  LockOpenOutlined as UnlockIcon,
  LockOutlined as LockIcon,
  PrintOutlined as PrintIcon,
  RefreshOutlined as RefreshIcon,
  SendOutlined as SubmitIcon,
  SwapHorizOutlined as SwapIcon,
  WarningAmberOutlined as ConflictIcon,
} from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import {
  CentralTimetableEntry,
  SubstituteCandidateOption,
  TimetableDay,
  TimetableManagementBundle,
  TimetableMode,
  TimetableSubjectAllocation,
  TimetableVersion,
} from '@xyratech/shared-types/staff';
import { ErrorState, LoadingState, MetricCard, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

const ALL_DAYS: TimetableDay[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function downloadCsv(filename: string, rows: string[][]): void {
  const csv = rows
    .map((r) => r.map((c) => `"${String(c ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const CentralTimetablePage: React.FC = () => {
  const { user, notify } = useStaff();
  const [bundle, setBundle] = useState<TimetableManagementBundle | null>(null);
  const [selectedVersionId, setSelectedVersionId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);
  const [impossibleBanner, setImpossibleBanner] = useState<string[]>([]);

  // Matrix Filters
  const [matrixMode, setMatrixMode] = useState<'CLASS' | 'TEACHER' | 'ROOM'>('CLASS');
  const [matrixTarget, setMatrixTarget] = useState<string>('8-A');

  // Drag & Drop State
  const [dragPayload, setDragPayload] = useState<
    | { kind: 'ENTRY'; entry: CentralTimetableEntry }
    | { kind: 'ALLOCATION'; alloc: TimetableSubjectAllocation }
    | null
  >(null);

  // Dialogs
  const [newVerOpen, setNewVerOpen] = useState(false);
  const [newVerTitle, setNewVerTitle] = useState('Term I Revised Master Schedule');
  const [newVerMode, setNewVerMode] = useState<TimetableMode>('Regular');
  const [newVerAy, setNewVerAy] = useState('AY-2026-27');

  const [slotDialog, setSlotDialog] = useState<{
    open: boolean;
    day: TimetableDay;
    periodNumber: number;
    classSectionId: string;
    existing?: CentralTimetableEntry;
  } | null>(null);
  const [slotAllocId, setSlotAllocId] = useState('');
  const [slotRoom, setSlotRoom] = useState('Rm 204');
  const [slotLocked, setSlotLocked] = useState(false);

  const [emergencyOpen, setEmergencyOpen] = useState(false);
  const [emgClass, setEmgClass] = useState('8-A');
  const [emgDay, setEmgDay] = useState<TimetableDay>('Friday');
  const [emgPeriod, setEmgPeriod] = useState(1);
  const [emgAllocId, setEmgAllocId] = useState('');
  const [emgReason, setEmgReason] = useState('');

  // Structure draft state synced with active version
  const [structDraft, setStructDraft] = useState<TimetableVersion['structure'] | null>(null);

  // Allocation add state
  const [allocClass, setAllocClass] = useState('8-A');
  const [allocSubCode, setAllocSubCode] = useState('CSC-804');
  const [allocSubName, setAllocSubName] = useState('Computer Science & AI');
  const [allocDept, setAllocDept] = useState('Science');
  const [allocTeacherId, setAllocTeacherId] = useState('EMP-TCH-125');
  const [allocPeriods, setAllocPeriods] = useState(3);
  const [allocLab, setAllocLab] = useState(false);
  const [allocDouble, setAllocDouble] = useState(false);
  const [allocRoom, setAllocRoom] = useState('Computer Lab');

  // Substitute state
  const [subAbsentEmp, setSubAbsentEmp] = useState('EMP-TCH-112');
  const [subDate, setSubDate] = useState('2026-11-28');
  const [subDay, setSubDay] = useState<TimetableDay>('Friday');
  const [subPeriod, setSubPeriod] = useState(1);
  const [candidates, setCandidates] = useState<SubstituteCandidateOption[]>([]);
  const [subReason, setSubReason] = useState('Medical / official duty leave coverage');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getCentralTimetableWorkspace();
      setBundle(res);
      setSelectedVersionId((prev) =>
        prev && res.versions.some((v) => v.id === prev) ? prev : res.activeVersionId
      );
    } catch (err: any) {
      setError(err?.message || 'Unable to load Centralized Timetable Management workspace');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const activeVersion = useMemo(
    () =>
      bundle?.versions.find((v) => v.id === selectedVersionId) ||
      bundle?.versions[0] ||
      null,
    [bundle, selectedVersionId]
  );

  useEffect(() => {
    if (activeVersion) {
      setStructDraft(JSON.parse(JSON.stringify(activeVersion.structure)));
      if (activeVersion.allocations.length > 0 && !emgAllocId) {
        setEmgAllocId(activeVersion.allocations[0].id);
      }
    }
  }, [activeVersion, emgAllocId]);

  // Adjust default matrixTarget cleanly when switching matrixMode
  useEffect(() => {
    if (!bundle || !activeVersion) return;
    if (matrixMode === 'CLASS') {
      const classes = Array.from(new Set(activeVersion.allocations.map((a) => a.classSectionId)));
      if (!classes.includes(matrixTarget)) setMatrixTarget(classes[0] || '8-A');
    } else if (matrixMode === 'TEACHER') {
      if (!bundle.teachers.some((t) => t.employeeId === matrixTarget)) {
        setMatrixTarget(bundle.teachers[0]?.employeeId || '');
      }
    } else {
      const allRooms = [...activeVersion.structure.rooms, ...activeVersion.structure.labs];
      if (!allRooms.includes(matrixTarget)) setMatrixTarget(allRooms[0] || 'Rm 204');
    }
  }, [matrixMode, bundle, activeVersion, matrixTarget]);

  const isPrincipal = user?.role === 'PRINCIPAL';
  const isDraftEditable = Boolean(
    activeVersion && activeVersion.status !== 'Published' && activeVersion.status !== 'Archived'
  );

  const visibleEntries = useMemo(() => {
    if (!activeVersion) return [];
    return activeVersion.entries.filter((e) => {
      if (matrixMode === 'CLASS') return e.classSectionId === matrixTarget;
      if (matrixMode === 'TEACHER') return e.teacherEmployeeId === matrixTarget;
      return e.room === matrixTarget;
    });
  }, [activeVersion, matrixMode, matrixTarget]);

  const errorConflicts = useMemo(
    () => (activeVersion?.conflicts || []).filter((c) => c.severity === 'Error'),
    [activeVersion]
  );
  const warningConflicts = useMemo(
    () => (activeVersion?.conflicts || []).filter((c) => c.severity === 'Warning'),
    [activeVersion]
  );

  const absentTeacherSlotsOnDay = useMemo(() => {
    const pub =
      bundle?.versions.find((v) => v.status === 'Published') || activeVersion;
    if (!pub) return [];
    return pub.entries
      .filter((e) => e.teacherEmployeeId === subAbsentEmp && e.day === subDay)
      .sort((a, b) => a.periodNumber - b.periodNumber);
  }, [bundle, activeVersion, subAbsentEmp, subDay]);

  if (loading && !bundle) return <LoadingState lines={5} />;
  if (error) return <ErrorState message={error} onRetry={load} />;
  if (!bundle || !activeVersion) return null;

  const handleCreateVersion = async () => {
    try {
      const created = await staffApi.createTimetableVersion({
        title: newVerTitle.trim(),
        academicYearId: newVerAy,
        mode: newVerMode,
        cloneFromVersionId: activeVersion.id,
      });
      notify(`Created Timetable Draft v${created.versionNumber}: ${created.title}`, 'success');
      setNewVerOpen(false);
      await load();
      setSelectedVersionId(created.id);
    } catch (err: any) {
      notify(err?.message || 'Unable to create draft version', 'error');
    }
  };

  const handleAutoGenerate = async (preserveLocked: boolean) => {
    setImpossibleBanner([]);
    try {
      const res = await staffApi.autoGenerateTimetable(activeVersion.id, preserveLocked);
      if (res.impossibleReasons && res.impossibleReasons.length > 0) {
        setImpossibleBanner(res.impossibleReasons);
        notify('Impossible scheduling constraints detected — review conflicts tab.', 'error');
      } else {
        notify(
          preserveLocked
            ? 'Unlocked periods regenerated around fixed locked slots.'
            : 'Conflict-aware weekly timetable generated across working days.',
          'success'
        );
      }
      await load();
    } catch (err: any) {
      notify(err?.message || 'Auto-generation failed', 'error');
    }
  };

  const handleDropCell = async (day: TimetableDay, periodNumber: number) => {
    if (!dragPayload || !isDraftEditable) return;
    try {
      if (dragPayload.kind === 'ENTRY') {
        await staffApi.mutateTimetableSlot(activeVersion.id, {
          action: 'MOVE',
          entryId: dragPayload.entry.id,
          targetDay: day,
          targetPeriodNumber: periodNumber,
        });
        notify(`Moved ${dragPayload.entry.subjectName} to ${day} Period ${periodNumber}.`, 'success');
      } else {
        const a = dragPayload.alloc;
        await staffApi.mutateTimetableSlot(activeVersion.id, {
          action: 'SET',
          day,
          periodNumber,
          classSectionId: a.classSectionId,
          classLabel: a.classLabel,
          subjectCode: a.subjectCode,
          subjectName: a.subjectName,
          department: a.department,
          teacherEmployeeId: a.teacherEmployeeId,
          teacherName: a.teacherName,
          room: a.requiresLab && a.labRoom ? a.labRoom : a.preferredRoom,
          isPractical: a.requiresLab,
          isDoublePeriod: a.requiresDoublePeriod,
        });
        notify(`Scheduled ${a.subjectName} into ${day} P${periodNumber}.`, 'success');
      }
      setDragPayload(null);
      await load();
    } catch (err: any) {
      setDragPayload(null);
      notify(err?.message || 'Unable to update slot', 'error');
    }
  };

  const openSlotEditor = (day: TimetableDay, periodNumber: number, existing?: CentralTimetableEntry) => {
    if (!isDraftEditable) {
      notify('Published timetables cannot be edited directly. Click "+ New Version" to clone a Draft or use Principal Emergency Override.', 'info');
      return;
    }
    const targetCls = existing?.classSectionId || (matrixMode === 'CLASS' ? matrixTarget : '8-A');
    const matchingAlloc = activeVersion.allocations.find(
      (a) =>
        a.classSectionId === targetCls &&
        (!existing || a.subjectCode === existing.subjectCode)
    );
    setSlotAllocId(matchingAlloc?.id || activeVersion.allocations[0]?.id || '');
    setSlotRoom(existing?.room || matchingAlloc?.preferredRoom || 'Rm 204');
    setSlotLocked(Boolean(existing?.isLocked));
    setSlotDialog({ open: true, day, periodNumber, classSectionId: targetCls, existing });
  };

  const saveSlotModal = async () => {
    if (!slotDialog) return;
    const alloc = activeVersion.allocations.find((a) => a.id === slotAllocId);
    if (!alloc) return;
    try {
      await staffApi.mutateTimetableSlot(activeVersion.id, {
        action: 'SET',
        day: slotDialog.day,
        periodNumber: slotDialog.periodNumber,
        classSectionId: slotDialog.classSectionId,
        classLabel: alloc.classLabel,
        subjectCode: alloc.subjectCode,
        subjectName: alloc.subjectName,
        department: alloc.department,
        teacherEmployeeId: alloc.teacherEmployeeId,
        teacherName: alloc.teacherName,
        room: slotRoom,
        isPractical: alloc.requiresLab,
        isDoublePeriod: alloc.requiresDoublePeriod,
        isLocked: slotLocked,
      });
      setSlotDialog(null);
      notify('Timetable slot saved cleanly.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to save slot', 'error');
    }
  };

  const handleToggleLock = async (entryId: string) => {
    try {
      await staffApi.mutateTimetableSlot(activeVersion.id, { action: 'TOGGLE_LOCK', entryId });
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to toggle lock', 'error');
    }
  };

  const handleClearEntry = async (entryId: string) => {
    try {
      await staffApi.mutateTimetableSlot(activeVersion.id, { action: 'CLEAR', entryId });
      notify('Period slot cleared cleanly.', 'info');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Cannot clear locked slot', 'error');
    }
  };

  const handleSaveStructure = async () => {
    if (!structDraft) return;
    try {
      await staffApi.updateTimetableStructure(activeVersion.id, structDraft as unknown as Record<string, unknown>);
      notify('School timetable structure, days, breaks and timings updated.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to save structure', 'error');
    }
  };

  const handleAddAllocation = async () => {
    const teacher = bundle.teachers.find((t) => t.employeeId === allocTeacherId);
    const cls = bundle.classSections.find((c) => c.classSectionId === allocClass);
    if (!teacher) return;
    const nextList: TimetableSubjectAllocation[] = [
      ...activeVersion.allocations,
      {
        id: `alloc-${Date.now()}`,
        schoolId: activeVersion.schoolId,
        academicYearId: activeVersion.academicYearId,
        classSectionId: allocClass,
        classLabel: cls ? `${cls.className} – ${cls.section}` : allocClass,
        department: allocDept,
        subjectCode: allocSubCode.toUpperCase(),
        subjectName: allocSubName,
        teacherEmployeeId: teacher.employeeId,
        teacherName: teacher.fullName,
        periodsPerWeek: allocPeriods,
        practicalPeriodsPerWeek: allocLab ? Math.min(2, allocPeriods) : 0,
        requiresDoublePeriod: allocDouble,
        requiresLab: allocLab,
        preferredRoom: allocRoom,
        labRoom: allocLab ? allocRoom : undefined,
        maxTeacherWeeklyPeriods: 24,
      },
    ];
    try {
      await staffApi.updateTimetableAllocations(activeVersion.id, nextList);
      notify(`Added allocation: ${allocClass} ${allocSubName} (${teacher.fullName}).`, 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to add allocation', 'error');
    }
  };

  const handleRemoveAllocation = async (allocId: string) => {
    try {
      const nextList = activeVersion.allocations.filter((a) => a.id !== allocId);
      await staffApi.updateTimetableAllocations(activeVersion.id, nextList);
      notify('Subject allocation removed.', 'info');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Failed to remove allocation', 'error');
    }
  };

  const handleSubmitHod = async () => {
    try {
      await staffApi.submitTimetableForHodReview(activeVersion.id);
      notify('Submitted timetable draft to department HODs for mandatory verification.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Submission failed', 'error');
    }
  };

  const handlePublishFinal = async (emergencyOverride = false) => {
    try {
      await staffApi.publishTimetableVersion(
        activeVersion.id,
        emergencyOverride
          ? { emergencyOverride: true, emergencyNote: 'Principal emergency publication authorization' }
          : undefined
      );
      notify(
        `Timetable v${activeVersion.versionNumber} Published! Synced to Teachers, HODs, and Student/Parent portals.`,
        'success'
      );
      await load();
    } catch (err: any) {
      notify(err?.message || 'Publication blocked', 'error');
    }
  };

  const handleEmergencyOverride = async () => {
    const alloc = activeVersion.allocations.find((a) => a.id === emgAllocId);
    if (!alloc || !emgReason.trim()) return;
    try {
      await staffApi.emergencyOverrideTimetable(activeVersion.id, {
        day: emgDay,
        periodNumber: emgPeriod,
        classSectionId: emgClass,
        subjectCode: alloc.subjectCode,
        subjectName: alloc.subjectName,
        teacherEmployeeId: alloc.teacherEmployeeId,
        teacherName: alloc.teacherName,
        room: alloc.preferredRoom,
        reason: emgReason.trim(),
      });
      setEmergencyOpen(false);
      setEmgReason('');
      notify('Emergency timetable override published and notifications dispatched.', 'success');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Emergency override failed', 'error');
    }
  };

  const handleFindSubstitutes = async (slot: CentralTimetableEntry) => {
    setSubDay(slot.day);
    setSubPeriod(slot.periodNumber);
    try {
      const list = await staffApi.findSubstituteCandidates({
        absentTeacherEmployeeId: slot.teacherEmployeeId,
        day: slot.day,
        periodNumber: slot.periodNumber,
        date: subDate,
        department: slot.department,
      });
      setCandidates(list);
    } catch (err: any) {
      notify(err?.message || 'Unable to fetch candidates', 'error');
    }
  };

  const handleAssignSubstitute = async (candidate: SubstituteCandidateOption, slot: CentralTimetableEntry) => {
    try {
      await staffApi.assignSubstituteTeacher({
        date: subDate,
        day: slot.day,
        periodNumber: slot.periodNumber,
        classSectionId: slot.classSectionId,
        absentTeacherEmployeeId: slot.teacherEmployeeId,
        substituteTeacherEmployeeId: candidate.employeeId,
        reason: subReason.trim() || 'Leave coverage',
      });
      notify(`Assigned ${candidate.fullName} as substitute for ${slot.classSectionId} (${slot.day} P${slot.periodNumber}).`, 'success');
      setCandidates([]);
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to assign substitute', 'error');
    }
  };

  const handleReviewSwap = async (swapId: string, decision: 'Approved' | 'Rejected') => {
    try {
      await staffApi.reviewPeriodSwapRequest(swapId, decision);
      notify(`Period swap ${decision.toLowerCase()} cleanly.`, decision === 'Approved' ? 'success' : 'info');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Swap review failed', 'error');
    }
  };

  const handleExportCsv = () => {
    const header = ['Day', 'Period', 'Timing', 'Class', 'Subject Code', 'Subject', 'Teacher', 'Room', 'Locked'];
    const dataRows = visibleEntries
      .slice()
      .sort((a, b) => a.day.localeCompare(b.day) || a.periodNumber - b.periodNumber)
      .map((e) => [
        e.day,
        `P${e.periodNumber}`,
        `${e.startTime}-${e.endTime}`,
        e.classSectionId,
        e.subjectCode,
        e.subjectName,
        e.teacherName,
        e.room,
        e.isLocked ? 'Locked' : 'Flexible',
      ]);
    downloadCsv(`xyraschool-timetable-v${activeVersion.versionNumber}-${matrixTarget}.csv`, [header, ...dataRows]);
    notify('Exported timetable spreadsheet CSV.', 'success');
  };

  const classOptions = Array.from(
    new Set([
      ...bundle.classSections.map((c) => c.classSectionId),
      ...activeVersion.allocations.map((a) => a.classSectionId),
    ])
  );
  const allRooms = [...activeVersion.structure.rooms, ...activeVersion.structure.labs];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {/* Header & Lifecycle Actions */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="h5" fontWeight={700}>
              Centralized Timetable Management
            </Typography>
            <StatusBadge status={activeVersion.status} />
            {activeVersion.mode === 'Examination / Temporary' && (
              <Chip size="small" label="Exam / Temporary Mode" color="warning" />
            )}
          </Box>
          <Typography variant="body2" color="text.secondary">
            Academic configuration, constraint-checked auto-generation, drag-and-drop editing, mandatory HOD review, Principal publication &amp; substitutions
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <TextField
            select
            size="small"
            label="Timetable Version"
            value={activeVersion.id}
            onChange={(e) => setSelectedVersionId(e.target.value)}
            sx={{ minWidth: 260 }}
          >
            {bundle.versions.map((v) => (
              <MenuItem key={v.id} value={v.id}>
                v{v.versionNumber} — {v.title} ({v.status})
              </MenuItem>
            ))}
          </TextField>
          <Button size="small" variant="outlined" startIcon={<AddIcon />} onClick={() => setNewVerOpen(true)}>
            New / Clone Draft
          </Button>
          <Button size="small" variant="outlined" startIcon={<ExportIcon />} onClick={handleExportCsv}>
            Export CSV
          </Button>
          <Button size="small" variant="outlined" startIcon={<PrintIcon />} onClick={() => window.print()}>
            Print / PDF
          </Button>
        </Box>
      </Box>

      {/* Workflow Stepper & Role Publication Authority Banner */}
      <Card sx={{ borderLeft: '4px solid #0f766e' }}>
        <CardContent sx={{ p: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2, alignItems: 'center' }}>
          <Box>
            <Typography variant="subtitle2" fontWeight={700}>
              Active Version v{activeVersion.versionNumber}: {activeVersion.title} ({activeVersion.academicYearLabel})
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Pipeline: Admin/Principal Draft &rarr; Conflict Analysis &rarr; Mandatory HOD Review (
              {activeVersion.hodReviews.filter((r) => r.decision === 'Verified').length}/{activeVersion.hodReviews.length} Depts Verified)
              &rarr; Principal Final Publication
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {isDraftEditable && (
              <>
                <Button size="small" variant="outlined" startIcon={<AutoGenIcon />} onClick={() => handleAutoGenerate(false)}>
                  Auto-Generate
                </Button>
                <Button size="small" variant="outlined" startIcon={<RefreshIcon />} onClick={() => handleAutoGenerate(true)}>
                  Regenerate Unlocked
                </Button>
                <Button size="small" variant="contained" startIcon={<SubmitIcon />} onClick={handleSubmitHod} sx={{ bgcolor: '#1e40af' }}>
                  Submit for HOD Review
                </Button>
              </>
            )}
            {isPrincipal && activeVersion.status !== 'Published' && activeVersion.status !== 'Archived' && (
              <Button
                size="small"
                variant="contained"
                startIcon={<PublishIcon />}
                onClick={() => handlePublishFinal(false)}
                sx={{ bgcolor: '#059669' }}
              >
                Approve &amp; Publish Final Timetable
              </Button>
            )}
            {!isPrincipal && activeVersion.status !== 'Published' && (
              <Chip
                size="small"
                icon={<LockIcon fontSize="small" />}
                label="Final Publish Authority: Principal Only"
                variant="outlined"
                color="info"
              />
            )}
            {isPrincipal && activeVersion.status === 'Published' && (
              <Button
                size="small"
                variant="contained"
                color="warning"
                onClick={() => setEmergencyOpen(true)}
              >
                Emergency Override
              </Button>
            )}
          </Box>
        </CardContent>
      </Card>

      {impossibleBanner.length > 0 && (
        <Alert severity="error" onClose={() => setImpossibleBanner([])}>
          <Typography variant="subtitle2" fontWeight={700}>
            Impossible Timetable Constraints Blocked Generation:
          </Typography>
          {impossibleBanner.map((msg, i) => (
            <Typography key={i} variant="caption" display="block">
              • {msg}
            </Typography>
          ))}
        </Alert>
      )}

      {/* Top KPI Cards */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Scheduled Periods"
            value={activeVersion.entries.length}
            subtext={`${activeVersion.entries.filter((e) => e.isLocked).length} locked fixed slots`}
            icon={<AutoGenIcon />}
            tone="azure"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Conflict Status"
            value={errorConflicts.length === 0 ? 'Conflict-Free' : `${errorConflicts.length} Errors`}
            subtext={`${warningConflicts.length} workload/allocation warnings`}
            icon={<ConflictIcon />}
            tone={errorConflicts.length === 0 ? 'emerald' : 'rose'}
            onClick={() => setTab(3)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="HOD Verifications"
            value={`${activeVersion.hodReviews.filter((r) => r.decision === 'Verified').length}/${activeVersion.hodReviews.length}`}
            subtext="Mandatory dept sign-offs"
            icon={<PublishIcon />}
            tone="emerald"
            onClick={() => setTab(3)}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Pending Swaps & Subs"
            value={bundle.swapRequests.filter((s) => s.status === 'Pending').length}
            subtext={`${bundle.substituteAssignments.length} substitute logs`}
            icon={<SwapIcon />}
            tone="amber"
            onClick={() => setTab(5)}
          />
        </Grid>
      </Grid>

      <Paper elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ px: 2, borderBottom: '1px solid #e2e8f0' }}>
          <Tab label="Weekly Matrix & Drag-Drop Editor" />
          <Tab label="Structure, Timings & Breaks" />
          <Tab label="Subject & Workload Allocations" />
          <Tab label={`Conflicts (${activeVersion.conflicts.length}) & HOD Reviews`} />
          <Tab label={`Substitute Teachers (${bundle.substituteAssignments.length})`} />
          <Tab label="Swap Requests & Version History" />
        </Tabs>

        <Box sx={{ p: 2.5 }}>
          {/* TAB 0: Matrix & Drag-Drop Editor */}
          {tab === 0 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                  <TextField
                    select
                    size="small"
                    label="View Mode"
                    value={matrixMode}
                    onChange={(e) => setMatrixMode(e.target.value as 'CLASS' | 'TEACHER' | 'ROOM')}
                    sx={{ minWidth: 160 }}
                  >
                    <MenuItem value="CLASS">By Class &amp; Section</MenuItem>
                    <MenuItem value="TEACHER">By Teacher</MenuItem>
                    <MenuItem value="ROOM">By Classroom / Lab</MenuItem>
                  </TextField>
                  <TextField
                    select
                    size="small"
                    label={matrixMode === 'CLASS' ? 'Class Section' : matrixMode === 'TEACHER' ? 'Teacher' : 'Room / Lab'}
                    value={matrixTarget}
                    onChange={(e) => setMatrixTarget(e.target.value)}
                    sx={{ minWidth: 220 }}
                  >
                    {matrixMode === 'CLASS' &&
                      classOptions.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                    {matrixMode === 'TEACHER' &&
                      bundle.teachers.map((t) => (
                        <MenuItem key={t.employeeId} value={t.employeeId}>
                          {t.fullName} ({t.department})
                        </MenuItem>
                      ))}
                    {matrixMode === 'ROOM' &&
                      allRooms.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                  </TextField>
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {isDraftEditable
                    ? 'Drag any subject chip or existing period card into a target cell, or click any cell to edit/lock.'
                    : 'Published timetable (Read-only preview). Clone into a Draft or use Emergency Override to change.'}
                </Typography>
              </Box>

              {/* Draggable Subject Allocation Palette when editing Class Draft */}
              {isDraftEditable && matrixMode === 'CLASS' && (
                <Paper elevation={0} sx={{ p: 1.5, bgcolor: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: 2 }}>
                  <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" mb={1}>
                    DRAGGABLE SUBJECT ALLOCATION PALETTE ({matrixTarget}) — Drag onto a period cell:
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {activeVersion.allocations
                      .filter((a) => a.classSectionId === matrixTarget)
                      .map((alloc) => {
                        const scheduled = activeVersion.entries.filter(
                          (e) => e.classSectionId === alloc.classSectionId && e.subjectCode === alloc.subjectCode
                        ).length;
                        return (
                          <Chip
                            key={alloc.id}
                            draggable
                            onDragStart={() => setDragPayload({ kind: 'ALLOCATION', alloc })}
                            icon={<DragIcon fontSize="small" />}
                            label={`${alloc.subjectName} (${scheduled}/${alloc.periodsPerWeek}) • ${alloc.teacherName}`}
                            size="small"
                            sx={{
                              cursor: 'grab',
                              bgcolor: scheduled === alloc.periodsPerWeek ? '#ecfdf5' : '#fffbeb',
                              border: '1px solid #cbd5e1',
                              fontWeight: 600,
                            }}
                          />
                        );
                      })}
                  </Box>
                </Paper>
              )}

              {/* Weekly Schedule Grid including Breaks & Assembly */}
              <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
                <Table size="small" sx={{ minWidth: 880 }}>
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700, width: 130 }}>Period / Window</TableCell>
                      {activeVersion.structure.workingDays.map((day) => (
                        <TableCell key={day} sx={{ fontWeight: 700 }}>
                          {day}
                        </TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {activeVersion.structure.periodDefinitions.map((pDef) => {
                      if (pDef.kind !== 'Teaching') {
                        return (
                          <TableRow key={`${pDef.kind}-${pDef.periodNumber}`} sx={{ bgcolor: '#f1f5f9' }}>
                            <TableCell sx={{ fontWeight: 700, color: '#475569' }}>
                              {pDef.label}
                              <Typography variant="caption" display="block">
                                {pDef.startTime} – {pDef.endTime}
                              </Typography>
                            </TableCell>
                            <TableCell colSpan={activeVersion.structure.workingDays.length} align="center">
                              <Typography variant="caption" fontWeight={600} color="text.secondary">
                                {pDef.kind} ({pDef.startTime} – {pDef.endTime})
                              </Typography>
                            </TableCell>
                          </TableRow>
                        );
                      }

                      return (
                        <TableRow key={`p-${pDef.periodNumber}`}>
                          <TableCell sx={{ fontWeight: 700, verticalAlign: 'top' }}>
                            P{pDef.periodNumber}
                            <Typography variant="caption" display="block" color="text.secondary">
                              {pDef.startTime} – {pDef.endTime}
                            </Typography>
                          </TableCell>
                          {activeVersion.structure.workingDays.map((day) => {
                            const isBeyondSaturday =
                              day === 'Saturday' && pDef.periodNumber > activeVersion.structure.saturdayPeriods;
                            if (isBeyondSaturday) {
                              return (
                                <TableCell key={day} sx={{ bgcolor: '#f8fafc', color: '#94a3b8' }}>
                                  <Typography variant="caption">Half Day Off</Typography>
                                </TableCell>
                              );
                            }

                            const cellEntries = visibleEntries.filter(
                              (e) => e.day === day && e.periodNumber === pDef.periodNumber
                            );
                            const primary = cellEntries[0];
                            const hasCellConflict =
                              cellEntries.length > 1 ||
                              errorConflicts.some(
                                (c) => c.day === day && c.periodNumber === pDef.periodNumber && primary && c.description.includes(primary.teacherName)
                              );

                            return (
                              <TableCell
                                key={day}
                                onDragOver={(ev) => {
                                  if (isDraftEditable) ev.preventDefault();
                                }}
                                onDrop={() => handleDropCell(day, pDef.periodNumber)}
                                sx={{
                                  verticalAlign: 'top',
                                  p: 1,
                                  minWidth: 135,
                                  border: hasCellConflict ? '2px solid #dc2626' : undefined,
                                  bgcolor: primary?.isTemporaryOverride
                                    ? '#fffbeb'
                                    : primary?.isLocked
                                      ? '#eff6ff'
                                      : undefined,
                                }}
                              >
                                {primary ? (
                                  <Box
                                    draggable={isDraftEditable && !primary.isLocked}
                                    onDragStart={() => setDragPayload({ kind: 'ENTRY', entry: primary })}
                                    sx={{
                                      p: 1,
                                      borderRadius: 1.5,
                                      border: '1px solid #cbd5e1',
                                      bgcolor: '#ffffff',
                                      cursor: isDraftEditable && !primary.isLocked ? 'grab' : 'pointer',
                                    }}
                                    onClick={() => openSlotEditor(day, pDef.periodNumber, primary)}
                                  >
                                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 0.5 }}>
                                      <Typography variant="caption" fontWeight={700} noWrap>
                                        {primary.subjectName}
                                      </Typography>
                                      {isDraftEditable && (
                                        <Box sx={{ display: 'flex' }} onClick={(ev) => ev.stopPropagation()}>
                                          <Tooltip title={primary.isLocked ? 'Unlock fixed period' : 'Lock fixed period'}>
                                            <IconButton size="small" sx={{ p: 0.25 }} onClick={() => handleToggleLock(primary.id)}>
                                              {primary.isLocked ? <LockIcon sx={{ fontSize: 13, color: '#1d4ed8' }} /> : <UnlockIcon sx={{ fontSize: 13 }} />}
                                            </IconButton>
                                          </Tooltip>
                                          <Tooltip title="Clear slot">
                                            <IconButton size="small" sx={{ p: 0.25 }} onClick={() => handleClearEntry(primary.id)}>
                                              <ClearIcon sx={{ fontSize: 13 }} />
                                            </IconButton>
                                          </Tooltip>
                                        </Box>
                                      )}
                                    </Box>
                                    <Typography variant="caption" display="block" color="text.secondary">
                                      {matrixMode === 'CLASS' ? primary.teacherName : primary.classSectionId} • {primary.room}
                                    </Typography>
                                    <Box sx={{ display: 'flex', gap: 0.5, mt: 0.5, flexWrap: 'wrap' }}>
                                      {primary.isDoublePeriod && <Chip size="small" label="Double" sx={{ height: 18, fontSize: '0.65rem' }} />}
                                      {primary.isPractical && <Chip size="small" label="Lab" color="info" sx={{ height: 18, fontSize: '0.65rem' }} />}
                                      {primary.isTemporaryOverride && <Chip size="small" label="Emergency Override" color="warning" sx={{ height: 18, fontSize: '0.65rem' }} />}
                                    </Box>
                                  </Box>
                                ) : (
                                  <Box
                                    onClick={() => matrixMode === 'CLASS' && openSlotEditor(day, pDef.periodNumber)}
                                    sx={{
                                      p: 1.5,
                                      borderRadius: 1.5,
                                      border: '1px dashed #cbd5e1',
                                      textAlign: 'center',
                                      cursor: isDraftEditable && matrixMode === 'CLASS' ? 'pointer' : 'default',
                                      '&:hover': isDraftEditable && matrixMode === 'CLASS' ? { bgcolor: '#f8fafc' } : undefined,
                                    }}
                                  >
                                    <Typography variant="caption" color="text.secondary">
                                      Free / Drop Here
                                    </Typography>
                                  </Box>
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* TAB 1: Timetable Configuration & Structure */}
          {tab === 1 && structDraft && (
            <Grid container spacing={2.5}>
              <Grid item xs={12}>
                <Alert severity="info">
                  Configure school timings, period durations, assembly, lunch &amp; short breaks, Saturday rules, and classrooms/labs.
                  {isDraftEditable ? ' Changes automatically recalculate period clocks cleanly.' : ' Read-only while Published.'}
                </Alert>
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>Working Days</Typography>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {ALL_DAYS.map((day) => (
                    <FormControlLabel
                      key={day}
                      control={
                        <Checkbox
                          disabled={!isDraftEditable}
                          checked={structDraft.workingDays.includes(day)}
                          onChange={(e) => {
                            const next = e.target.checked
                              ? [...structDraft.workingDays, day]
                              : structDraft.workingDays.filter((d) => d !== day);
                            setStructDraft({ ...structDraft, workingDays: ALL_DAYS.filter((d) => next.includes(d)) });
                          }}
                        />
                      }
                      label={day}
                    />
                  ))}
                </Box>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Saturday Schedule"
                  disabled={!isDraftEditable}
                  value={structDraft.saturdayMode}
                  onChange={(e) => setStructDraft({ ...structDraft, saturdayMode: e.target.value as any })}
                >
                  <MenuItem value="Full Day">Full Day</MenuItem>
                  <MenuItem value="Half Day">Half Day</MenuItem>
                  <MenuItem value="Alternate Saturdays">Alternate Saturdays</MenuItem>
                  <MenuItem value="Off">Off</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Saturday Teaching Periods"
                  disabled={!isDraftEditable}
                  value={structDraft.saturdayPeriods}
                  onChange={(e) => setStructDraft({ ...structDraft, saturdayPeriods: Number(e.target.value) })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="Assembly Start Time"
                  disabled={!isDraftEditable}
                  value={structDraft.assemblyTime}
                  onChange={(e) => setStructDraft({ ...structDraft, assemblyTime: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  label="Period 1 Start Time"
                  disabled={!isDraftEditable}
                  value={structDraft.schoolOpenTime}
                  onChange={(e) => setStructDraft({ ...structDraft, schoolOpenTime: e.target.value })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Periods Per Day"
                  disabled={!isDraftEditable}
                  value={structDraft.periodsPerDay}
                  onChange={(e) => setStructDraft({ ...structDraft, periodsPerDay: Number(e.target.value) })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Period Duration (mins)"
                  disabled={!isDraftEditable}
                  value={structDraft.periodDurationMinutes}
                  onChange={(e) => setStructDraft({ ...structDraft, periodDurationMinutes: Number(e.target.value) })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Short Break After Period #"
                  disabled={!isDraftEditable}
                  value={structDraft.shortBreakAfterPeriod}
                  onChange={(e) => setStructDraft({ ...structDraft, shortBreakAfterPeriod: Number(e.target.value) })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Short Break Mins"
                  disabled={!isDraftEditable}
                  value={structDraft.shortBreakDurationMinutes}
                  onChange={(e) => setStructDraft({ ...structDraft, shortBreakDurationMinutes: Number(e.target.value) })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Lunch After Period #"
                  disabled={!isDraftEditable}
                  value={structDraft.lunchBreakAfterPeriod}
                  onChange={(e) => setStructDraft({ ...structDraft, lunchBreakAfterPeriod: Number(e.target.value) })}
                />
              </Grid>
              <Grid item xs={12} sm={6} md={3}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Lunch Duration Mins"
                  disabled={!isDraftEditable}
                  value={structDraft.lunchBreakDurationMinutes}
                  onChange={(e) => setStructDraft({ ...structDraft, lunchBreakDurationMinutes: Number(e.target.value) })}
                />
              </Grid>
              {isDraftEditable && (
                <Grid item xs={12}>
                  <Button variant="contained" onClick={handleSaveStructure} sx={{ bgcolor: '#0f766e' }}>
                    Save Structure &amp; Recalculate Timings
                  </Button>
                </Grid>
              )}
            </Grid>
          )}

          {/* TAB 2: Subject & Workload Allocations */}
          {tab === 2 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
              {isDraftEditable && (
                <Card variant="outlined">
                  <CardContent sx={{ p: 2 }}>
                    <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                      Add Class Subject &amp; Teacher Allocation Rule
                    </Typography>
                    <Grid container spacing={1.5} alignItems="center">
                      <Grid item xs={6} sm={2}>
                        <TextField select fullWidth size="small" label="Class" value={allocClass} onChange={(e) => setAllocClass(e.target.value)}>
                          {classOptions.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                        </TextField>
                      </Grid>
                      <Grid item xs={6} sm={2}>
                        <TextField fullWidth size="small" label="Code" value={allocSubCode} onChange={(e) => setAllocSubCode(e.target.value)} />
                      </Grid>
                      <Grid item xs={12} sm={3}>
                        <TextField fullWidth size="small" label="Subject Name" value={allocSubName} onChange={(e) => setAllocSubName(e.target.value)} />
                      </Grid>
                      <Grid item xs={12} sm={3}>
                        <TextField select fullWidth size="small" label="Assigned Teacher" value={allocTeacherId} onChange={(e) => {
                          setAllocTeacherId(e.target.value);
                          const t = bundle.teachers.find((x) => x.employeeId === e.target.value);
                          if (t) setAllocDept(t.department);
                        }}>
                          {bundle.teachers.map((t) => (
                            <MenuItem key={t.employeeId} value={t.employeeId}>
                              {t.fullName} ({t.department})
                            </MenuItem>
                          ))}
                        </TextField>
                      </Grid>
                      <Grid item xs={4} sm={2}>
                        <TextField fullWidth size="small" type="number" label="Periods/Wk" value={allocPeriods} onChange={(e) => setAllocPeriods(Number(e.target.value))} />
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <TextField select fullWidth size="small" label="Room / Lab" value={allocRoom} onChange={(e) => setAllocRoom(e.target.value)}>
                          {allRooms.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                        </TextField>
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <FormControlLabel control={<Checkbox checked={allocLab} onChange={(e) => setAllocLab(e.target.checked)} />} label="Requires Lab" />
                      </Grid>
                      <Grid item xs={6} sm={3}>
                        <FormControlLabel control={<Checkbox checked={allocDouble} onChange={(e) => setAllocDouble(e.target.checked)} />} label="Double Period" />
                      </Grid>
                      <Grid item xs={12} sm={3}>
                        <Button fullWidth variant="contained" startIcon={<AddIcon />} onClick={handleAddAllocation} sx={{ bgcolor: '#0284c7' }}>
                          Add Allocation
                        </Button>
                      </Grid>
                    </Grid>
                  </CardContent>
                </Card>
              )}

              <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Class</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Subject</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Assigned Teacher</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Periods/Wk</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Room / Lab Rules</TableCell>
                      {isDraftEditable && <TableCell align="right" sx={{ fontWeight: 700 }}>Remove</TableCell>}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {activeVersion.allocations.map((a) => (
                      <TableRow key={a.id} hover>
                        <TableCell sx={{ fontWeight: 700 }}>{a.classSectionId}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontWeight={600}>{a.subjectName}</Typography>
                          <Typography variant="caption" color="text.secondary">{a.subjectCode}</Typography>
                        </TableCell>
                        <TableCell>{a.department}</TableCell>
                        <TableCell>{a.teacherName}</TableCell>
                        <TableCell>{a.periodsPerWeek} ({a.practicalPeriodsPerWeek} practical)</TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                            <Chip size="small" label={a.preferredRoom} />
                            {a.requiresLab && <Chip size="small" label={`Lab: ${a.labRoom || 'Required'}`} color="info" />}
                            {a.requiresDoublePeriod && <Chip size="small" label="Double Period" color="warning" />}
                          </Box>
                        </TableCell>
                        {isDraftEditable && (
                          <TableCell align="right">
                            <IconButton size="small" onClick={() => handleRemoveAllocation(a.id)}>
                              <ClearIcon fontSize="small" />
                            </IconButton>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* TAB 3: Conflicts & Mandatory HOD Verification */}
          {tab === 3 && (
            <Grid container spacing={2.5}>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Automatic Conflict Detector ({activeVersion.conflicts.length})
                </Typography>
                {activeVersion.conflicts.length === 0 ? (
                  <Alert severity="success">
                    Zero scheduling, teacher, classroom, lab, or weekly workload conflicts detected.
                  </Alert>
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {activeVersion.conflicts.map((c) => (
                      <Alert key={c.id} severity={c.severity === 'Error' ? 'error' : 'warning'}>
                        <Typography variant="caption" fontWeight={700} display="block">
                          {c.conflictType} • {c.targetLabel}
                        </Typography>
                        <Typography variant="body2">{c.description}</Typography>
                      </Alert>
                    ))}
                  </Box>
                )}
              </Grid>
              <Grid item xs={12} md={6}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Mandatory HOD Department Verifications
                </Typography>
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>HOD</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Decision</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Remarks</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {activeVersion.hodReviews.map((rev) => (
                        <TableRow key={rev.id}>
                          <TableCell sx={{ fontWeight: 600 }}>{rev.department}</TableCell>
                          <TableCell>{rev.hodName}</TableCell>
                          <TableCell><StatusBadge status={rev.decision} /></TableCell>
                          <TableCell>{rev.comments || '—'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>
            </Grid>
          )}

          {/* TAB 4: Substitute Teacher Scheduling */}
          {tab === 4 && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Card variant="outlined">
                <CardContent sx={{ p: 2 }}>
                  <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                    Assign Substitute Teacher for Absent Faculty
                  </Typography>
                  <Grid container spacing={1.5} alignItems="center">
                    <Grid item xs={12} sm={4}>
                      <TextField select fullWidth size="small" label="Absent Teacher" value={subAbsentEmp} onChange={(e) => { setSubAbsentEmp(e.target.value); setCandidates([]); }}>
                        {bundle.teachers.map((t) => (
                          <MenuItem key={t.employeeId} value={t.employeeId}>{t.fullName} ({t.department})</MenuItem>
                        ))}
                      </TextField>
                    </Grid>
                    <Grid item xs={6} sm={2}>
                      <TextField fullWidth size="small" label="Date" value={subDate} onChange={(e) => setSubDate(e.target.value)} />
                    </Grid>
                    <Grid item xs={6} sm={2}>
                      <TextField select fullWidth size="small" label="Day" value={subDay} onChange={(e) => { setSubDay(e.target.value as TimetableDay); setCandidates([]); }}>
                        {ALL_DAYS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
                      </TextField>
                    </Grid>
                    <Grid item xs={12} sm={4}>
                      <TextField fullWidth size="small" label="Substitution Reason" value={subReason} onChange={(e) => setSubReason(e.target.value)} />
                    </Grid>
                  </Grid>

                  <Typography variant="caption" fontWeight={700} color="text.secondary" display="block" mt={2} mb={1}>
                    Affected Classes for Selected Teacher on {subDay}:
                  </Typography>
                  <Grid container spacing={1}>
                    {absentTeacherSlotsOnDay.map((slot) => (
                      <Grid item xs={12} md={4} key={slot.id}>
                        <Paper variant="outlined" sx={{ p: 1.5, borderColor: candidates.length && subPeriod === slot.periodNumber ? '#0284c7' : undefined }}>
                          <Typography variant="subtitle2" fontWeight={700}>
                            P{slot.periodNumber} ({slot.startTime}) — {slot.classSectionId}
                          </Typography>
                          <Typography variant="caption" display="block" color="text.secondary" mb={1}>
                            {slot.subjectName} • Room: {slot.room}
                          </Typography>
                          <Button size="small" variant="outlined" onClick={() => handleFindSubstitutes(slot)}>
                            Find Free Substitutes
                          </Button>
                        </Paper>
                      </Grid>
                    ))}
                    {absentTeacherSlotsOnDay.length === 0 && (
                      <Grid item xs={12}>
                        <Typography variant="caption" color="text.secondary">
                          No teaching classes scheduled for this teacher on {subDay}.
                        </Typography>
                      </Grid>
                    )}
                  </Grid>

                  {candidates.length > 0 && absentTeacherSlotsOnDay.find((s) => s.periodNumber === subPeriod) && (
                    <Box sx={{ mt: 2 }}>
                      <Divider sx={{ mb: 1.5 }} />
                      <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                        Ranked Substitute Candidates for Period {subPeriod} ({subDay})
                      </Typography>
                      <TableContainer component={Paper} variant="outlined">
                        <Table size="small">
                          <TableHead sx={{ bgcolor: '#f8fafc' }}>
                            <TableRow>
                              <TableCell sx={{ fontWeight: 700 }}>Candidate</TableCell>
                              <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                              <TableCell sx={{ fontWeight: 700 }}>Availability &amp; Fit</TableCell>
                              <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            {candidates.map((c) => {
                              const slot = absentTeacherSlotsOnDay.find((s) => s.periodNumber === subPeriod)!;
                              return (
                                <TableRow key={c.employeeId}>
                                  <TableCell sx={{ fontWeight: 600 }}>{c.fullName}</TableCell>
                                  <TableCell>{c.department}</TableCell>
                                  <TableCell>
                                    <Chip size="small" label={c.recommendationNote} color={c.isFreeAtSlot ? 'success' : 'default'} variant="outlined" />
                                  </TableCell>
                                  <TableCell align="right">
                                    <Button
                                      size="small"
                                      variant="contained"
                                      disabled={!c.isFreeAtSlot}
                                      onClick={() => handleAssignSubstitute(c, slot)}
                                      sx={{ bgcolor: '#0284c7' }}
                                    >
                                      Assign Substitute
                                    </Button>
                                  </TableCell>
                                </TableRow>
                              );
                            })}
                          </TableBody>
                        </Table>
                      </TableContainer>
                    </Box>
                  )}
                </CardContent>
              </Card>

              <Typography variant="subtitle1" fontWeight={700}>Substitute Assignment History</Typography>
              <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
                <Table size="small">
                  <TableHead sx={{ bgcolor: '#f8fafc' }}>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Date / Slot</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Class &amp; Subject</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Absent Teacher</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Substitute</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {bundle.substituteAssignments.map((s) => (
                      <TableRow key={s.id}>
                        <TableCell>{s.date} • {s.day} P{s.periodNumber}</TableCell>
                        <TableCell>{s.classSectionId} — {s.subjectName}</TableCell>
                        <TableCell>{s.absentTeacherName}</TableCell>
                        <TableCell sx={{ fontWeight: 600 }}>{s.substituteTeacherName}</TableCell>
                        <TableCell><StatusBadge status={s.status} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            </Box>
          )}

          {/* TAB 5: Swaps & Version History */}
          {tab === 5 && (
            <Grid container spacing={2.5}>
              <Grid item xs={12}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Teacher Period Swap Requests ({bundle.swapRequests.length})
                </Typography>
                <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0', borderRadius: 2 }}>
                  <Table size="small">
                    <TableHead sx={{ bgcolor: '#f8fafc' }}>
                      <TableRow>
                        <TableCell sx={{ fontWeight: 700 }}>Class</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Requester Period</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Proposed Exchange</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Conflict Check</TableCell>
                        <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>Decision</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {bundle.swapRequests.map((s) => (
                        <TableRow key={s.id}>
                          <TableCell sx={{ fontWeight: 700 }}>{s.classSectionId}</TableCell>
                          <TableCell>{s.requesterName} ({s.fromDay} P{s.fromPeriod} • {s.fromSubjectName})</TableCell>
                          <TableCell>{s.targetTeacherName} ({s.targetDay} P{s.targetPeriod} • {s.targetSubjectName})</TableCell>
                          <TableCell>
                            <Chip
                              size="small"
                              label={s.hasConflict ? s.conflictSummary || 'Conflict Detected' : 'Conflict-Free'}
                              color={s.hasConflict ? 'error' : 'success'}
                              variant="outlined"
                            />
                          </TableCell>
                          <TableCell><StatusBadge status={s.status} /></TableCell>
                          <TableCell align="right">
                            {s.status === 'Pending' ? (
                              <Box sx={{ display: 'flex', gap: 0.75, justifyContent: 'flex-end' }}>
                                <Button size="small" variant="contained" color="success" disabled={s.hasConflict} onClick={() => handleReviewSwap(s.id, 'Approved')}>Approve</Button>
                                <Button size="small" variant="outlined" color="error" onClick={() => handleReviewSwap(s.id, 'Rejected')}>Reject</Button>
                              </Box>
                            ) : (
                              <Typography variant="caption" color="text.secondary">{s.reviewedByName || 'Processed'}</Typography>
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              </Grid>

              <Grid item xs={12}>
                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  Version History &amp; Approval Audit Trail (v{activeVersion.versionNumber})
                </Typography>
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {activeVersion.history.map((h, idx) => (
                    <Paper key={idx} variant="outlined" sx={{ p: 1.5, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                      <Box>
                        <Typography variant="body2" fontWeight={700}>{h.action}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {h.actorName} ({h.actorRole}) {h.note ? `• ${h.note}` : ''}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary">{new Date(h.timestamp).toLocaleString()}</Typography>
                    </Paper>
                  ))}
                </Box>
              </Grid>
            </Grid>
          )}
        </Box>
      </Paper>

      {/* Dialog: Create New / Clone / Temporary Exam Timetable Version */}
      <Dialog open={newVerOpen} onClose={() => setNewVerOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Create / Clone Timetable Version</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
          <TextField label="Version Title" value={newVerTitle} onChange={(e) => setNewVerTitle(e.target.value)} fullWidth size="small" />
          <TextField select label="Academic Year" value={newVerAy} onChange={(e) => setNewVerAy(e.target.value)} fullWidth size="small">
            {bundle.academicYears.map((ay) => <MenuItem key={ay.id} value={ay.id}>{ay.label} ({ay.status})</MenuItem>)}
          </TextField>
          <TextField select label="Timetable Mode" value={newVerMode} onChange={(e) => setNewVerMode(e.target.value as TimetableMode)} fullWidth size="small">
            <MenuItem value="Regular">Regular Academic Timetable</MenuItem>
            <MenuItem value="Examination / Temporary">Examination / Temporary Special Timetable</MenuItem>
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setNewVerOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreateVersion} sx={{ bgcolor: '#0f766e' }}>Create Draft</Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: Manual Period Slot Editor */}
      <Dialog open={Boolean(slotDialog?.open)} onClose={() => setSlotDialog(null)} maxWidth="xs" fullWidth>
        <DialogTitle>
          Edit Slot — {slotDialog?.classSectionId} ({slotDialog?.day} P{slotDialog?.periodNumber})
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
          <TextField select label="Subject Allocation" value={slotAllocId} onChange={(e) => {
            setSlotAllocId(e.target.value);
            const found = activeVersion.allocations.find((x) => x.id === e.target.value);
            if (found) setSlotRoom(found.requiresLab && found.labRoom ? found.labRoom : found.preferredRoom);
          }} fullWidth size="small">
            {activeVersion.allocations
              .filter((a) => !slotDialog || a.classSectionId === slotDialog.classSectionId)
              .map((a) => (
                <MenuItem key={a.id} value={a.id}>
                  {a.subjectName} — {a.teacherName}
                </MenuItem>
              ))}
          </TextField>
          <TextField select label="Classroom / Laboratory" value={slotRoom} onChange={(e) => setSlotRoom(e.target.value)} fullWidth size="small">
            {allRooms.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
          </TextField>
          <FormControlLabel
            control={<Checkbox checked={slotLocked} onChange={(e) => setSlotLocked(e.target.checked)} />}
            label="Lock as Fixed Period (preserved during regeneration)"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSlotDialog(null)}>Cancel</Button>
          <Button variant="contained" startIcon={<EditIcon />} onClick={saveSlotModal} sx={{ bgcolor: '#0284c7' }}>
            Save Slot
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog: Principal Emergency Override */}
      <Dialog open={emergencyOpen} onClose={() => setEmergencyOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Principal Emergency Timetable Override</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '12px !important' }}>
          <Alert severity="warning">
            Authorizes immediate change on the live Published timetable, syncs teacher/student portals, and logs a high-priority audit event.
          </Alert>
          <Grid container spacing={1.5}>
            <Grid item xs={4}>
              <TextField select fullWidth size="small" label="Class" value={emgClass} onChange={(e) => setEmgClass(e.target.value)}>
                {classOptions.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={4}>
              <TextField select fullWidth size="small" label="Day" value={emgDay} onChange={(e) => setEmgDay(e.target.value as TimetableDay)}>
                {ALL_DAYS.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={4}>
              <TextField fullWidth size="small" type="number" label="Period #" value={emgPeriod} onChange={(e) => setEmgPeriod(Number(e.target.value))} />
            </Grid>
          </Grid>
          <TextField select fullWidth size="small" label="Assign Subject & Teacher" value={emgAllocId} onChange={(e) => setEmgAllocId(e.target.value)}>
            {activeVersion.allocations.map((a) => (
              <MenuItem key={a.id} value={a.id}>{a.classSectionId}: {a.subjectName} ({a.teacherName})</MenuItem>
            ))}
          </TextField>
          <TextField fullWidth size="small" label="Emergency Reason (Mandatory)" value={emgReason} onChange={(e) => setEmgReason(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEmergencyOpen(false)}>Cancel</Button>
          <Button variant="contained" color="warning" disabled={!emgReason.trim()} onClick={handleEmergencyOverride}>
            Authorize &amp; Broadcast Override
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
