import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, Card, CardContent, MenuItem, TextField, Typography } from '@mui/material';
import { ArrowBack as BackIcon } from '@mui/icons-material';
import { useNavigate, useParams } from 'react-router-dom';
import { useTeacherBasePath } from '../../shared/hooks/useStaff';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';
import { TeacherPermittedStudentProfile, TeacherStudentListItem } from '@xyratech/shared-types/staff';
import {
  AccessDeniedState,
  EmptyState,
  LoadingState,
} from '@xyratech/shared-ui';
import { CentralStudentProfile } from '@xyratech/shared-ui';

export const TeacherStudentProfilePage: React.FC = () => {
  const { studentId } = useParams<{ studentId?: string }>();
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const { notify, schoolContext } = useStaff();

  const [directory, setDirectory] = useState<TeacherStudentListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string>(studentId || '');
  const [profileData, setProfileData] = useState<TeacherPermittedStudentProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (studentId) setSelectedId(studentId);
  }, [studentId]);

  useEffect(() => {
    let active = true;
    staffApi
      .getStudents()
      .then((list) => {
        if (!active) return;
        setDirectory(list);
        if (!studentId && list[0]) {
          setSelectedId(list[0].studentId);
        }
      })
      .catch(() => {
        // Ignore directory preload errors; main profile load surfaces access errors
      });
    return () => {
      active = false;
    };
  }, [studentId]);

  const loadProfile = useCallback(async (id: string) => {
    if (!id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await staffApi.getStudentProfile(id);
      setProfileData(res);
    } catch (err: any) {
      setProfileData(null);
      setError(err?.message || 'Access denied or student profile unavailable.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile(selectedId);
  }, [selectedId, loadProfile]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Card>
        <CardContent sx={{ p: 2, display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <Button size="small" startIcon={<BackIcon />} onClick={() => navigate(`${basePath}/students`)}>
              Back to Directory
            </Button>
            {directory.length > 0 && (
              <TextField
                select
                size="small"
                label="Select Assigned Student"
                value={selectedId}
                onChange={(e) => navigate(`${basePath}/students/${e.target.value}`)}
                sx={{ minWidth: { xs: '100%', sm: 290 } }}
              >
                {directory.map((s) => (
                  <MenuItem key={s.studentId} value={s.studentId}>
                    {s.fullName} ({s.admissionNumber} • {s.classSectionId})
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Box>
          <Typography variant="caption" color="text.secondary" fontWeight={600}>
            Connected to Central ERP Student Profile (Read-Only Teacher Scope)
          </Typography>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState lines={4} />
      ) : error ? (
        <AccessDeniedState title="Student Profile Access Restricted" message={error} />
      ) : !profileData ? (
        <EmptyState title="Select a Student" description="Choose an assigned student to view their central profile." />
      ) : (
        <CentralStudentProfile
          viewerRole="TEACHER"
          student={profileData.profile}
          attendanceSummary={profileData.attendanceSummary}
          examinations={profileData.examinations}
          homework={profileData.homework}
          canViewParentContact={profileData.canViewParentContact}
          branding={schoolContext?.branding}
          onViewFullExams={() => navigate(`${basePath}/examinations`)}
          onDownloadedReportCard={(name) => notify(`Report card exported for ${name}.`, 'success')}
        />
      )}
    </Box>
  );
};
