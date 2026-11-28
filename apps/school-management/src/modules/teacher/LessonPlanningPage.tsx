import React, { useCallback, useEffect, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { Add as AddIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { LessonPlanItem, TeacherSubjectAssignment } from '@xyratech/shared-types/staff';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, ErrorState, LoadingState, StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../shared/hooks/useStaff';

export const LessonPlanningPage: React.FC = () => {
  const { user, notify } = useStaff();
  const [plans, setPlans] = useState<LessonPlanItem[]>([]);
  const [subjects, setSubjects] = useState<TeacherSubjectAssignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState(false);

  const [subjectCode, setSubjectCode] = useState('');
  const [classSectionId, setClassSectionId] = useState('');
  const [unitTitle, setUnitTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [plannedDate, setPlannedDate] = useState('2026-12-01');
  const [teachingMethod, setTeachingMethod] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lp, subs] = await Promise.all([staffApi.getLessonPlans(), staffApi.getSubjects()]);
      setPlans(lp);
      setSubjects(subs);
      if (!subjectCode && subs[0]) setSubjectCode(subs[0].code);
      if (!classSectionId && user?.assignedClassSections[0]) setClassSectionId(user.assignedClassSections[0]);
    } catch (err: any) {
      setError(err?.message || 'Unable to load lesson plans');
    } finally {
      setLoading(false);
    }
  }, [classSectionId, subjectCode, user]);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const subj = subjects.find((s) => s.code === subjectCode);
    try {
      await staffApi.createLessonPlan({
        subjectCode,
        subjectName: subj?.name || subjectCode,
        classSectionId,
        unitTitle: unitTitle.trim(),
        topic: topic.trim(),
        plannedDate,
        status: 'Planned',
        teachingMethod: teachingMethod.trim(),
      });
      notify('Lesson plan added.', 'success');
      setOpen(false);
      setUnitTitle('');
      setTopic('');
      setTeachingMethod('');
      await load();
    } catch (err: any) {
      notify(err?.message || 'Unable to create lesson plan', 'error');
    }
  };

  if (loading && plans.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Lesson Planning & Delivery</Typography>
          <Typography variant="body2" color="text.secondary">
            Weekly instructional plans mapped to your curriculum units and assigned classes
          </Typography>
        </Box>
        {user?.permissions.canCreateAssignments && (
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => setOpen(true)} sx={{ bgcolor: '#0284c7' }}>
            New Lesson Plan
          </Button>
        )}
      </Box>

      {plans.length === 0 ? (
        <EmptyState title="No Lesson Plans" description="No instructional plans logged for your subjects yet." />
      ) : (
        <Grid container spacing={2.5}>
          {plans.map((lp) => (
            <Grid item xs={12} md={6} key={lp.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Typography variant="caption" color="#0284c7" fontWeight={700}>
                      {lp.subjectCode} • Class {lp.classSectionId} • {formatShortDate(lp.plannedDate)}
                    </Typography>
                    <StatusBadge status={lp.status === 'Completed' ? 'PAID' : lp.status === 'In Progress' ? 'PENDING' : 'UPCOMING'} />
                  </Box>
                  <Typography variant="subtitle1" fontWeight={700}>{lp.topic}</Typography>
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1 }}>
                    {lp.unitTitle} • By {lp.teacherName}
                  </Typography>
                  <Typography variant="body2" color="#334155">
                    Method: {lp.teachingMethod}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>Add Lesson Plan</DialogTitle>
        <DialogContent dividers>
          <Box component="form" id="lp-form" onSubmit={handleAdd} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth size="small" label="Subject" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)}>
                  {subjects.map((s) => <MenuItem key={s.code} value={s.code}>{s.name} ({s.code})</MenuItem>)}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={6}>
                <TextField select fullWidth size="small" label="Class" value={classSectionId} onChange={(e) => setClassSectionId(e.target.value)}>
                  {(user?.assignedClassSections || []).map((c) => <MenuItem key={c} value={c}>Class {c}</MenuItem>)}
                </TextField>
              </Grid>
            </Grid>
            <TextField size="small" label="Curriculum Unit" value={unitTitle} onChange={(e) => setUnitTitle(e.target.value)} required />
            <TextField size="small" label="Lesson Topic" value={topic} onChange={(e) => setTopic(e.target.value)} required />
            <TextField size="small" type="date" label="Planned Date" value={plannedDate} onChange={(e) => setPlannedDate(e.target.value)} InputLabelProps={{ shrink: true }} />
            <TextField size="small" multiline rows={2} label="Teaching Method / Aids" value={teachingMethod} onChange={(e) => setTeachingMethod(e.target.value)} required />
          </Box>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} color="inherit">Cancel</Button>
          <Button type="submit" form="lp-form" variant="contained" sx={{ bgcolor: '#0284c7' }}>Save Lesson Plan</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
