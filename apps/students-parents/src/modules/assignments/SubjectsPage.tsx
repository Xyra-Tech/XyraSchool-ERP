import React from 'react';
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
import { MenuBookOutlined as SubjectIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import { EmptyState, ErrorState, LoadingState, useLanguage } from '@xyratech/shared-ui';

export const SubjectsPage: React.FC = () => {
  const navigate = useNavigate();
  const { bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t } = useLanguage();

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Subjects Enrolled')}
        description="No academic subjects are currently enrolled for this student."
      />
    );
  }

  const { student } = bundle;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography variant="h5">
            {t('My Subjects')} ({student.subjects.length})
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Enrolled subjects, faculty contacts, and Term 2 syllabus completion
          </Typography>
        </Box>
        <Button
          variant="outlined"
          size="small"
          onClick={() => navigate('/portal/student/materials')}
        >
          {t('Browse Learning Materials')}
        </Button>
      </Box>

      <Grid container spacing={2.5}>
        {student.subjects.map((sub) => (
          <Grid item xs={12} md={6} key={sub.id}>
            <Card sx={{ height: '100%' }}>
              <CardContent sx={{ p: 2.5 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.25 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                    <Box
                      sx={{
                        width: 38,
                        height: 38,
                        borderRadius: 2,
                        bgcolor: '#e0f2fe',
                        color: '#0284c7',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <SubjectIcon fontSize="small" />
                    </Box>
                    <Box>
                      <Typography variant="subtitle1" fontWeight={700}>
                        {sub.name}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                        {sub.code} • {sub.weeklyPeriods} periods / week
                      </Typography>
                    </Box>
                  </Box>
                  <Chip size="small" label={sub.type} sx={{ fontWeight: 600, bgcolor: '#f1f5f9' }} />
                </Box>

                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.75 }}>
                  {sub.description}
                </Typography>

                <Box sx={{ mb: 1.75 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.4 }}>
                    <Typography variant="caption" color="text.secondary" fontWeight={600}>
                      Syllabus Progress
                    </Typography>
                    <Typography variant="caption" fontWeight={700} color="#0284c7">
                      {sub.syllabusProgress}%
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={sub.syllabusProgress}
                    sx={{ height: 7, borderRadius: 1, bgcolor: '#f1f5f9' }}
                  />
                </Box>

                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary">
                  Subject Teacher: <strong>{sub.teacherName}</strong> ({sub.teacherEmail})
                </Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>
    </Box>
  );
};
