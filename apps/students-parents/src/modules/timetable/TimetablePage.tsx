import React, { useState } from 'react';
import {
  Box,
  Button,
  ButtonGroup,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  Typography,
} from '@mui/material';
import { TodayOutlined as TodayIcon } from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { EmptyState, ErrorState, LoadingState, useLanguage } from '@xyratech/shared-ui';

export const TimetablePage: React.FC = () => {
  const { bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t } = useLanguage();
  const [viewMode, setViewMode] = useState<'WEEKLY' | 'DAILY'>('WEEKLY');

  const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const currentDayName = dayNames[new Date().getDay()];
  const [selectedDay, setSelectedDay] = useState<string>(
    currentDayName === 'Sunday' ? 'Monday' : currentDayName
  );

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Timetable Published')}
        description="No timetable has been published for your class section yet."
      />
    );
  }

  const { timetable, student } = bundle;
  if (timetable.length === 0) {
    return (
      <EmptyState
        title={t('No Timetable Published')}
        description="Class schedules will appear once assigned by the academic coordinator."
      />
    );
  }

  const activeDaySchedule =
    timetable.find((d) => d.day === selectedDay) || timetable[0];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 1.5,
        }}
      >
        <Box>
          <Typography variant="h5">
            {t('Timetable')} — {student.className} {student.section}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Weekly & daily period schedules with current-day highlighting
          </Typography>
        </Box>

        <ButtonGroup size="small">
          <Button
            variant={viewMode === 'WEEKLY' ? 'contained' : 'outlined'}
            onClick={() => setViewMode('WEEKLY')}
            sx={viewMode === 'WEEKLY' ? { bgcolor: '#0284c7' } : undefined}
          >
            {t('Weekly View')}
          </Button>
          <Button
            variant={viewMode === 'DAILY' ? 'contained' : 'outlined'}
            onClick={() => setViewMode('DAILY')}
            sx={viewMode === 'DAILY' ? { bgcolor: '#0284c7' } : undefined}
          >
            {t('Daily View')}
          </Button>
        </ButtonGroup>
      </Box>

      {viewMode === 'DAILY' && (
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {timetable.map((d) => {
            const isToday = d.day === currentDayName;
            const active = d.day === activeDaySchedule.day;
            return (
              <Chip
                key={d.day}
                clickable
                icon={isToday ? <TodayIcon sx={{ fontSize: 16 }} /> : undefined}
                label={isToday ? `${d.day} (Today)` : d.day}
                onClick={() => setSelectedDay(d.day)}
                sx={{
                  fontWeight: 600,
                  bgcolor: active ? '#0284c7' : '#ffffff',
                  color: active ? '#ffffff' : '#334155',
                  border: '1px solid #e2e8f0',
                }}
              />
            );
          })}
        </Box>
      )}

      {viewMode === 'WEEKLY' ? (
        <Grid container spacing={2}>
          {timetable.map((dayItem) => {
            const isToday = dayItem.day === currentDayName;
            return (
              <Grid item xs={12} md={6} lg={4} key={dayItem.day}>
                <Card
                  sx={{
                    height: '100%',
                    border: isToday ? '1.5px solid #0284c7' : '1px solid #e2e8f0',
                  }}
                >
                  <Box
                    sx={{
                      px: 2.25,
                      py: 1.35,
                      bgcolor: isToday ? '#f0f9ff' : '#f8fafc',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <Typography variant="subtitle2" fontWeight={700} color={isToday ? '#0369a1' : '#0f172a'}>
                      {dayItem.day}
                    </Typography>
                    {isToday && (
                      <Chip
                        size="small"
                        label="Today"
                        sx={{ height: 20, fontSize: '0.68rem', bgcolor: '#0284c7', color: '#ffffff', fontWeight: 700 }}
                      />
                    )}
                  </Box>
                  <Divider />
                  <CardContent sx={{ p: 2 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                      {dayItem.periods.map((p) => (
                        <Box
                          key={p.periodNumber}
                          sx={{
                            p: 1.25,
                            borderRadius: 1.5,
                            bgcolor: '#f8fafc',
                            border: '1px solid #f1f5f9',
                          }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.25 }}>
                            <Typography variant="caption" fontWeight={700} color="#0284c7">
                              Period {p.periodNumber}
                            </Typography>
                            <Typography variant="caption" color="#64748b">
                              {p.startTime} – {p.endTime}
                            </Typography>
                          </Box>
                          <Typography variant="body2" fontWeight={700}>
                            {p.subjectName}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {p.teacherName} • {p.room}
                          </Typography>
                        </Box>
                      ))}
                    </Box>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      ) : (
        <Card>
          <Box sx={{ px: 2.5, py: 1.5, bgcolor: '#f0f9ff', display: 'flex', alignItems: 'center', gap: 1 }}>
            <TodayIcon sx={{ color: '#0284c7' }} />
            <Typography variant="subtitle1" fontWeight={700}>
              {activeDaySchedule.day} Schedule
            </Typography>
          </Box>
          <Divider />
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              {activeDaySchedule.periods.map((p) => (
                <Box
                  key={p.periodNumber}
                  sx={{
                    p: 1.75,
                    borderRadius: 2,
                    border: '1px solid #e2e8f0',
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1.5,
                  }}
                >
                  <Box>
                    <Typography variant="subtitle2" fontWeight={700}>
                      Period {p.periodNumber}: {p.subjectName} ({p.subjectCode})
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      Teacher: {p.teacherName} • {p.room}
                    </Typography>
                  </Box>
                  <Chip
                    label={`${p.startTime} – ${p.endTime}`}
                    sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}
                  />
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}
    </Box>
  );
};
