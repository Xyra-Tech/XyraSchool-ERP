import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  Typography,
} from '@mui/material';
import {
  PeopleOutline as StudentsIcon,
  CalendarViewWeekOutlined as TimetableIcon,
  FactCheckOutlined as AttendanceIcon,
  VisibilityOutlined as ViewIcon,
  SupervisorAccountOutlined as ClassTeacherIcon,
} from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { useTeacherBasePath } from '../../shared/hooks/useStaff';
import { useStaff } from '../../app/providers/StaffProvider';
import { staffApi } from '@xyratech/api-client/staff';
import {
  AssignedClassSummary,
  TeacherStudentListItem,
  TeacherTimetableSlot,
} from '@xyratech/shared-types/staff';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  StatusBadge,
} from '@xyratech/shared-ui';

export const MyClassesPage: React.FC = () => {
  const navigate = useNavigate();
  const basePath = useTeacherBasePath();
  const { user } = useStaff();
  const [classes, setClasses] = useState<AssignedClassSummary[]>([]);
  const [students, setStudents] = useState<TeacherStudentListItem[]>([]);
  const [timetable, setTimetable] = useState<TeacherTimetableSlot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedClass, setSelectedClass] = useState<AssignedClassSummary | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [clsRes, stuRes, ttRes] = await Promise.all([
        staffApi.getClasses(),
        staffApi.getStudents(),
        staffApi.getTimetable(),
      ]);
      setClasses(clsRes);
      setStudents(stuRes);
      setTimetable(ttRes);
    } catch (err: any) {
      setError(err?.message || 'Unable to load assigned classes');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  if (loading && classes.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">My Assigned Classes</Typography>
        <Typography variant="body2" color="text.secondary">
          Classrooms and teaching sections mapped to {user?.fullName} for AY {user?.academicYear}
        </Typography>
      </Box>

      {classes.length === 0 ? (
        <EmptyState
          title="No Classes Assigned"
          description="You do not currently have any class sections assigned in the central ERP schedule."
        />
      ) : (
        <Grid container spacing={2.5}>
          {classes.map((cls) => (
            <Grid item xs={12} md={6} key={cls.classSectionId}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 3 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                    <Box>
                      <Typography variant="h6" fontWeight={700}>
                        {cls.className} – Section {cls.section}
                      </Typography>
                      <Typography variant="body2" color="text.secondary">
                        Room {cls.roomNumber} • Academic Year {cls.academicYear}
                      </Typography>
                    </Box>
                    {cls.isClassTeacher ? (
                      <Chip size="small" label="Class Teacher" sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }} />
                    ) : (
                      <Chip size="small" label="Subject Class" variant="outlined" />
                    )}
                  </Box>

                  <Divider sx={{ my: 1.5 }} />

                  <Grid container spacing={1.5} sx={{ mb: 2 }}>
                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">Subject(s)</Typography>
                      <Typography variant="body2" fontWeight={700}>{cls.subjectNames.join(', ') || 'Advisory'}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">Enrolled Students</Typography>
                      <Typography variant="body2" fontWeight={700}>{cls.totalStudents}</Typography>
                    </Grid>
                    <Grid item xs={6} sm={4}>
                      <Typography variant="caption" color="text.secondary">Class Avg</Typography>
                      <Typography variant="body2" fontWeight={700}>{cls.averagePercentage}%</Typography>
                    </Grid>
                  </Grid>

                  <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0', mb: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Box>
                      <Typography variant="caption" fontWeight={700} color="#475569" display="block">
                        TODAY'S ATTENDANCE SUMMARY
                      </Typography>
                      <Typography variant="body2">
                        {cls.attendanceMarkedToday
                          ? `${cls.presentToday} Present • ${cls.absentToday} Absent • ${cls.leaveToday} Leave`
                          : 'Attendance not yet submitted for today'}
                      </Typography>
                    </Box>
                    <StatusBadge status={cls.attendanceMarkedToday ? 'PAID' : 'PENDING'} />
                  </Box>

                  <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                    <Button size="small" variant="contained" startIcon={<ViewIcon />} onClick={() => setSelectedClass(cls)} sx={{ bgcolor: '#0284c7' }}>
                      View Class
                    </Button>
                    <Button size="small" variant="outlined" startIcon={<StudentsIcon />} onClick={() => navigate(`${basePath}/students?class=${cls.classSectionId}`)}>
                      View Students
                    </Button>
                    <Button size="small" variant="outlined" startIcon={<TimetableIcon />} onClick={() => navigate(`${basePath}/timetable?class=${cls.classSectionId}`)}>
                      View Timetable
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AttendanceIcon />}
                      disabled={!user?.permissions.canMarkAttendance}
                      onClick={() => navigate(`${basePath}/attendance?class=${cls.classSectionId}`)}
                    >
                      Mark Attendance
                    </Button>
                    {cls.isClassTeacher && (
                      <Button
                        size="small"
                        variant="outlined"
                        color="success"
                        startIcon={<ClassTeacherIcon />}
                        onClick={() => navigate(`${basePath}/class-teacher`)}
                      >
                        Class Teacher Workspace
                      </Button>
                    )}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      {/* Class Detail Modal */}
      <Dialog open={Boolean(selectedClass)} onClose={() => setSelectedClass(null)} maxWidth="md" fullWidth>
        <DialogTitle fontWeight={700}>
          {selectedClass?.className} – Section {selectedClass?.section} Overview
        </DialogTitle>
        <DialogContent dividers>
          {selectedClass && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Weekly Periods for {selectedClass.classSectionId}
                </Typography>
                <Grid container spacing={1}>
                  {timetable
                    .filter((t) => !t.isFreePeriod && t.classSectionId === selectedClass.classSectionId)
                    .slice(0, 6)
                    .map((t) => (
                      <Grid item xs={12} sm={6} key={t.id}>
                        <Box sx={{ p: 1.25, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                          <Typography variant="caption" fontWeight={700} color="#0284c7">
                            {t.day} • Period {t.periodNumber} ({t.startTime})
                          </Typography>
                          <Typography variant="body2" fontWeight={600}>
                            {t.subjectName} • {t.room}
                          </Typography>
                        </Box>
                      </Grid>
                    ))}
                </Grid>
              </Box>

              <Box>
                <Typography variant="subtitle2" fontWeight={700} gutterBottom>
                  Student Roster Summary
                </Typography>
                <Grid container spacing={1}>
                  {students
                    .filter((s) => s.classSectionId === selectedClass.classSectionId)
                    .map((s) => (
                      <Grid item xs={12} sm={6} key={s.studentId}>
                        <Box
                          onClick={() => {
                            setSelectedClass(null);
                            navigate(`${basePath}/students/${s.studentId}`);
                          }}
                          sx={{
                            p: 1.25,
                            borderRadius: 1.5,
                            border: '1px solid #e2e8f0',
                            cursor: 'pointer',
                            display: 'flex',
                            justifyContent: 'space-between',
                            '&:hover': { borderColor: '#0284c7', bgcolor: '#f8fafc' },
                          }}
                        >
                          <Box>
                            <Typography variant="body2" fontWeight={700}>{s.fullName}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              Roll #{s.rollNumber} • {s.admissionNumber}
                            </Typography>
                          </Box>
                          <Chip size="small" label={`${s.attendancePercentage}% Att.`} />
                        </Box>
                      </Grid>
                    ))}
                </Grid>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedClass(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
