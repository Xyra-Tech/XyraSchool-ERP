import React, { useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  MenuItem,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import {
  CheckCircleOutline as PresentIcon,
  CancelOutlined as AbsentIcon,
  EventNoteOutlined as LeaveIcon,
  PercentOutlined as PercentIcon,
  CalendarMonthOutlined as CalendarIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { computeAttendanceStats, formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { AttendanceDayStatus, AttendanceEntry } from '@xyratech/shared-types/portal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  PortalDataTable,
  TableColumn,
  useLanguage,
} from '@xyratech/shared-ui';

const DAY_STYLE: Record<
  AttendanceDayStatus,
  { short: string; label: string; bg: string; color: string; border: string }
> = {
  PRESENT: { short: 'P', label: 'Present', bg: '#ecfdf5', color: '#065f46', border: '#a7f3d0' },
  ABSENT: { short: 'A', label: 'Absent', bg: '#fef2f2', color: '#991b1b', border: '#fecaca' },
  LEAVE: { short: 'LV', label: 'Leave', bg: '#e0f2fe', color: '#0369a1', border: '#bae6fd' },
  LATE: { short: 'L', label: 'Late', bg: '#fff7ed', color: '#9a3412', border: '#fed7aa' },
  HALF_DAY: { short: 'HD', label: 'Half Day', bg: '#fef3c7', color: '#92400e', border: '#fde68a' },
  HOLIDAY: { short: 'H', label: 'Holiday', bg: '#f1f5f9', color: '#475569', border: '#cbd5e1' },
};

export const AttendancePage: React.FC = () => {
  const { bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t, language } = useLanguage();

  const years = useMemo(() => {
    if (!bundle) return ['2026–2027'];
    const unique = Array.from(new Set(bundle.attendance.map((a) => a.academicYear)));
    return unique.length > 0 ? unique : [bundle.student.academicYear];
  }, [bundle]);

  const [selectedYear, setSelectedYear] = useState<string>('2026–2027');
  const activeYear = years.includes(selectedYear) ? selectedYear : years[0];

  const months = useMemo(() => {
    if (!bundle) return ['2026-11'];
    const list = Array.from(
      new Set(
        bundle.attendance
          .filter((a) => a.academicYear === activeYear)
          .map((a) => a.date.slice(0, 7))
      )
    ).sort((a, b) => b.localeCompare(a));
    return list.length > 0 ? list : ['2026-11'];
  }, [bundle, activeYear]);

  const [selectedMonth, setSelectedMonth] = useState<string>('2026-11');
  const activeMonth = months.includes(selectedMonth) ? selectedMonth : months[0];

  const yearRecords = useMemo(
    () => (bundle ? bundle.attendance.filter((a) => a.academicYear === activeYear) : []),
    [bundle, activeYear]
  );

  const monthRecords = useMemo(
    () => yearRecords.filter((a) => a.date.startsWith(activeMonth)),
    [yearRecords, activeMonth]
  );

  const monthStats = useMemo(() => computeAttendanceStats(monthRecords), [monthRecords]);
  const yearStats = useMemo(() => computeAttendanceStats(yearRecords), [yearRecords]);

  const calendarCells = useMemo(() => {
    const [y, m] = activeMonth.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const totalDays = new Date(y, m, 0).getDate();
    const offset = (first.getDay() + 6) % 7;
    const map = new Map<string, AttendanceEntry>();
    monthRecords.forEach((r) => map.set(r.date, r));

    const cells: Array<{ day: number | null; iso?: string; rec?: AttendanceEntry }> = [];
    for (let i = 0; i < offset; i++) cells.push({ day: null });
    for (let d = 1; d <= totalDays; d++) {
      const iso = `${activeMonth}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso, rec: map.get(iso) });
    }
    return cells;
  }, [activeMonth, monthRecords]);

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Attendance Data Available')}
        description="No attendance records found for this account yet. Attendance will update in real time as daily roll calls are recorded by class teachers."
      />
    );
  }

  const locale = language === 'ta' ? 'ta-IN' : 'en-IN';
  const formatMonth = (ym: string) => {
    const [y, m] = ym.split('-').map(Number);
    return new Date(y, m - 1, 1).toLocaleDateString(locale, {
      month: 'long',
      year: 'numeric',
    });
  };

  const columns: TableColumn<AttendanceEntry>[] = [
    {
      id: 'date',
      label: t('Date'),
      sortValue: (r) => r.date,
      render: (r) => <Typography variant="body2" fontWeight={600}>{formatShortDate(r.date)}</Typography>,
    },
    {
      id: 'day',
      label: 'Day',
      render: (r) => new Date(r.date).toLocaleDateString(locale, { weekday: 'short' }),
    },
    {
      id: 'status',
      label: t('Status'),
      sortValue: (r) => r.status,
      render: (r) => {
        const st = DAY_STYLE[r.status];
        return (
          <Chip
            size="small"
            label={`${t(st.label)} (${st.short})`}
            sx={{ bgcolor: st.bg, color: st.color, fontWeight: 600, border: `1px solid ${st.border}` }}
          />
        );
      },
    },
    { id: 'checkInTime', label: t('Check-In'), render: (r) => r.checkInTime || '—' },
    { id: 'remarks', label: t('Notes / Reason'), render: (r) => r.remarks || '—' },
    { id: 'recordedBy', label: t('Recorded By'), render: (r) => r.recordedBy },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('Attendance')} — {bundle.student.fullName}</Typography>
        <Typography variant="body2" color="text.secondary">
          Monthly attendance calendar, summary metrics, and daily attendance log
        </Typography>
      </Box>

      {/* Summary Cards */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Attendance Percentage')}
            value={`${yearStats.percentage}%`}
            subtext={`AY ${activeYear} (${yearStats.workingDays} working days)`}
            icon={<PercentIcon fontSize="small" />}
            tone="emerald"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Present Days')}
            value={yearStats.presentDays}
            subtext={`${monthStats.presentDays} ${t('Present').toLowerCase()} — ${formatMonth(activeMonth)}`}
            icon={<PresentIcon fontSize="small" />}
            tone="azure"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Absent Days')}
            value={yearStats.absentDays}
            subtext={`${monthStats.absentDays} ${t('Absent').toLowerCase()}`}
            icon={<AbsentIcon fontSize="small" />}
            tone={yearStats.absentDays > 8 ? 'rose' : 'amber'}
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label={t('Leave Days')}
            value={yearStats.leaveDays}
            subtext={`${yearStats.lateDays} late • ${yearStats.halfDays} half-day`}
            icon={<LeaveIcon fontSize="small" />}
            tone="neutral"
          />
        </Grid>
      </Grid>

      {/* Monthly Calendar */}
      <Card>
        <Box
          sx={{
            px: 2.5,
            py: 1.75,
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 1.5,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <CalendarIcon sx={{ color: '#0284c7' }} />
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                {formatMonth(activeMonth)}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Monthly Summary: {monthStats.percentage}% ({monthStats.presentDays}/{monthStats.workingDays} days)
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label="Academic Year"
              value={activeYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              sx={{ minWidth: 150 }}
            >
              {years.map((y) => (
                <MenuItem key={y} value={y}>
                  {y}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Month"
              value={activeMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              sx={{ minWidth: 170 }}
            >
              {months.map((m) => (
                <MenuItem key={m} value={m}>
                  {formatMonth(m)}
                </MenuItem>
              ))}
            </TextField>
          </Box>
        </Box>
        <Divider />

        <CardContent sx={{ p: 2.5 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
            {(Object.keys(DAY_STYLE) as AttendanceDayStatus[]).map((key) => {
              const st = DAY_STYLE[key];
              return (
                <Chip
                  key={key}
                  size="small"
                  label={`${st.short} = ${st.label}`}
                  sx={{ bgcolor: st.bg, color: st.color, border: `1px solid ${st.border}`, fontWeight: 600 }}
                />
              );
            })}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1, mb: 1 }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => (
              <Typography key={w} variant="caption" align="center" fontWeight={700} color="#64748b">
                {w}
              </Typography>
            ))}
          </Box>

          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 1 }}>
            {calendarCells.map((cell, idx) => {
              if (!cell.day) return <Box key={`e-${idx}`} sx={{ minHeight: 52 }} />;
              const st = cell.rec ? DAY_STYLE[cell.rec.status] : null;
              const title = cell.rec
                ? `${formatShortDate(cell.iso)} • ${st?.label}${cell.rec.remarks ? ` — ${cell.rec.remarks}` : ''}`
                : `${formatShortDate(cell.iso)} • Weekend`;
              return (
                <Tooltip key={cell.iso} title={title} arrow>
                  <Box
                    sx={{
                      minHeight: 52,
                      p: 0.75,
                      borderRadius: 1.5,
                      border: `1px solid ${st ? st.border : '#f1f5f9'}`,
                      bgcolor: st ? st.bg : '#f8fafc',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="caption" fontWeight={600} sx={{ alignSelf: 'flex-start', lineHeight: 1 }}>
                      {cell.day}
                    </Typography>
                    <Typography variant="caption" fontWeight={700} color={st ? st.color : '#cbd5e1'}>
                      {st ? st.short : '—'}
                    </Typography>
                  </Box>
                </Tooltip>
              );
            })}
          </Box>
        </CardContent>
      </Card>

      {/* Daily Records */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.75 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Daily Attendance Records ({activeYear})
          </Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5 }}>
          <PortalDataTable
            rows={yearRecords}
            columns={columns}
            getRowId={(r) => r.id}
            searchPlaceholder="Search date or remarks..."
            searchText={(r) => `${formatShortDate(r.date)} ${r.status} ${r.remarks || ''}`}
            filterLabel="Status"
            filterOptions={[
              { label: 'Present', value: 'PRESENT' },
              { label: 'Absent', value: 'ABSENT' },
              { label: 'Leave', value: 'LEAVE' },
              { label: 'Late', value: 'LATE' },
              { label: 'Half Day', value: 'HALF_DAY' },
              { label: 'Holiday', value: 'HOLIDAY' },
            ]}
            filterValue={(r) => r.status}
          />
        </CardContent>
      </Card>
    </Box>
  );
};
