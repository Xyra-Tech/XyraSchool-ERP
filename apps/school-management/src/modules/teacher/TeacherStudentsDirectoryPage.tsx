import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Avatar, Box, Button, Chip, MenuItem, TextField, Typography } from '@mui/material';
import { VisibilityOutlined as ProfileIcon } from '@mui/icons-material';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTeacherBasePath } from '../../shared/hooks/useStaff';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';
import { TeacherStudentListItem } from '@xyratech/shared-types/staff';
import {
  ErrorState,
  LoadingState,
  PortalDataTable,
  StatusBadge,
  TableColumn,
} from '@xyratech/shared-ui';

export const TeacherStudentsDirectoryPage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const [searchParams] = useSearchParams();
  const { searchQuery } = useStaff();

  const [students, setStudents] = useState<TeacherStudentListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classFilter, setClassFilter] = useState<string>(searchParams.get('class') || 'ALL');
  const [nameQuery, setNameQuery] = useState<string>(searchParams.get('search') || searchQuery || '');

  useEffect(() => {
    setClassFilter(searchParams.get('class') || 'ALL');
    const urlSearch = searchParams.get('search');
    if (urlSearch !== null) setNameQuery(urlSearch);
  }, [searchParams]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStudents(await staffApi.getStudents());
    } catch (err: any) {
      setError(err?.message || 'Unable to load student directory');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const classOptions = useMemo(() => {
    const ids = Array.from(new Set(students.map((s) => s.classSectionId)));
    return ids.map((id) => ({ value: id, label: `Class ${id}` }));
  }, [students]);

  const filteredRows = useMemo(() => {
    return students.filter((s) => {
      if (classFilter !== 'ALL' && s.classSectionId !== classFilter) return false;
      if (nameQuery.trim()) {
        const q = nameQuery.trim().toLowerCase();
        return (
          s.fullName.toLowerCase().includes(q) ||
          s.admissionNumber.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [students, classFilter, nameQuery]);

  if (loading && students.length === 0) return <LoadingState lines={4} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const columns: TableColumn<TeacherStudentListItem>[] = [
    {
      id: 'name',
      label: 'Student',
      sortValue: (r) => r.fullName,
      render: (r) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: '#e0f2fe', color: '#0284c7', fontSize: '0.8rem', fontWeight: 700 }}>
            {r.firstName[0]}
            {r.lastName[0]}
          </Avatar>
          <Box>
            <Typography variant="body2" fontWeight={700}>{r.fullName}</Typography>
            <Typography variant="caption" color="text.secondary">{r.admissionNumber}</Typography>
          </Box>
        </Box>
      ),
    },
    {
      id: 'class',
      label: 'Class & Section',
      sortValue: (r) => r.classSectionId,
      render: (r) => `${r.className} – ${r.section}`,
    },
    {
      id: 'roll',
      label: 'Roll #',
      sortValue: (r) => Number(r.rollNumber),
      render: (r) => `#${r.rollNumber}`,
    },
    {
      id: 'attendance',
      label: 'Attendance',
      align: 'right',
      sortValue: (r) => r.attendancePercentage,
      render: (r) => (
        <Chip
          size="small"
          label={`${r.attendancePercentage}%`}
          sx={{
            bgcolor: r.attendancePercentage >= 85 ? '#ecfdf5' : '#fffbeb',
            color: r.attendancePercentage >= 85 ? '#065f46' : '#92400e',
            fontWeight: 700,
          }}
        />
      ),
    },
    {
      id: 'performance',
      label: 'Academic Avg',
      align: 'right',
      sortValue: (r) => r.academicAverage,
      render: (r) => <Typography variant="body2" fontWeight={700}>{r.academicAverage}%</Typography>,
    },
    {
      id: 'status',
      label: 'Status',
      render: (r) => <StatusBadge status={r.status} />,
    },
    {
      id: 'action',
      label: 'Profile',
      align: 'right',
      render: (r) => (
        <Button
          size="small"
          variant="outlined"
          startIcon={<ProfileIcon />}
          onClick={(e) => {
            e.stopPropagation();
            navigate(`${basePath}/students/${r.studentId}`);
          }}
        >
          View Profile
        </Button>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Student Directory</Typography>
        <Typography variant="body2" color="text.secondary">
          Permitted student rosters across your assigned classes ({filteredRows.length} shown)
        </Typography>
      </Box>

      <PortalDataTable
        rows={filteredRows}
        columns={columns}
        getRowId={(r) => r.studentId}
        rowsPerPageDefault={10}
        onRowClick={(r) => navigate(`${basePath}/students/${r.studentId}`)}
        toolbarExtra={
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, width: { xs: '100%', sm: 'auto' } }}>
            <TextField
              size="small"
              placeholder="Search name, admission #, roll #..."
              value={nameQuery}
              onChange={(e) => setNameQuery(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 240 }, bgcolor: '#ffffff' }}
            />
            <TextField
              select
              size="small"
              label="Class & Section"
              value={classFilter}
              onChange={(e) => setClassFilter(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 170 }, bgcolor: '#ffffff' }}
            >
              <MenuItem value="ALL">All Assigned Classes</MenuItem>
              {classOptions.map((o) => (
                <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>
              ))}
            </TextField>
          </Box>
        }
      />
    </Box>
  );
};
