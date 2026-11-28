import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Typography,
} from '@mui/material';
import { MenuBookOutlined as MaterialsIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTeacherBasePath } from '../../shared/hooks/useStaff';
import { staffApi } from '@xyratech/api-client/staff';
import { TeacherSubjectAssignment } from '@xyratech/shared-types/staff';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';

export const MySubjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const [subjects, setSubjects] = useState<TeacherSubjectAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setSubjects(await staffApi.getSubjects());
    } catch (err: any) {
      setError(err?.message || 'Unable to load assigned subjects');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && subjects.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">My Assigned Subjects</Typography>
        <Typography variant="body2" color="text.secondary">
          Curriculum syllabus progress, assigned class sections, and teaching resources
        </Typography>
      </Box>

      {subjects.length === 0 ? (
        <EmptyState title="No Subjects Assigned" description="No teaching subjects are mapped to your profile." />
      ) : (
        <Grid container spacing={2.5}>
          {subjects.map((sub) => (
            <Grid item xs={12} md={6} key={sub.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                    <Box>
                      <Typography variant="caption" color="#0284c7" fontWeight={700}>
                        {sub.code} • {sub.department} • {sub.type}
                      </Typography>
                      <Typography variant="h6" fontWeight={700}>
                        {sub.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Subject Teacher: {sub.teacherName} • Assigned Classes: {sub.classSections.join(', ')}
                      </Typography>
                    </Box>
                    <Chip size="small" label={`${sub.syllabusProgress}% Syllabus`} color="primary" variant="outlined" />
                  </Box>

                  <LinearProgress
                    variant="determinate"
                    value={sub.syllabusProgress}
                    sx={{ height: 7, borderRadius: 4, mb: 2, bgcolor: '#f1f5f9' }}
                  />

                  <Typography variant="caption" fontWeight={700} color="#475569" display="block" sx={{ mb: 1 }}>
                    SYLLABUS TRACKER
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1, mb: 2 }}>
                    {sub.syllabusUnits.map((u) => (
                      <Box
                        key={u.unit}
                        sx={{
                          px: 1.5,
                          py: 1,
                          borderRadius: 1.5,
                          bgcolor: '#f8fafc',
                          border: '1px solid #f1f5f9',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 1,
                        }}
                      >
                        <Box>
                          <Typography variant="caption" fontWeight={700} color="text.secondary">
                            {u.unit}
                          </Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {u.title}
                          </Typography>
                        </Box>
                        <StatusBadge
                          status={
                            u.status === 'Completed'
                              ? 'PAID'
                              : u.status === 'In Progress'
                                ? 'PENDING'
                                : 'UPCOMING'
                          }
                        />
                      </Box>
                    ))}
                  </Box>

                  <Divider sx={{ mb: 1.5 }} />
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="caption" color="text.secondary">
                      {sub.materialCount} learning materials linked
                    </Typography>
                    <Button
                      size="small"
                      startIcon={<MaterialsIcon />}
                      onClick={() => navigate(`${basePath}/resources?subject=${sub.code}`)}
                    >
                      Open Subject Materials
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};
