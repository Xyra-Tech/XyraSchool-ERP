import React, { useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  TextField,
  Typography,
} from '@mui/material';
import { formatDisplayDate } from '@xyratech/shared-utils/portalDataset';
import { StatusBadge } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherProfilePage: React.FC = () => {
  const { user, updateProfile, notify } = useStaff();
  const [mobile, setMobile] = useState(user?.mobile || '');
  const [qualification, setQualification] = useState(user?.qualification || '');
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const initials = user.fullName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ mobile: mobile.trim(), qualification: qualification.trim() });
    } catch (err: any) {
      notify(err?.message || 'Unable to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">My Faculty Profile</Typography>
        <Typography variant="body2" color="text.secondary">
          Employment record, classroom responsibilities, and authorized permission scopes
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 3, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ width: 64, height: 64, bgcolor: '#e0f2fe', color: '#0284c7', fontWeight: 700, fontSize: '1.3rem' }}>
              {initials}
            </Avatar>
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography variant="h6" fontWeight={700}>{user.fullName}</Typography>
                <StatusBadge status={user.employmentStatus} />
              </Box>
              <Typography variant="body2" color="text.secondary" fontWeight={600}>
                {user.employeeId} • {user.designation} • {user.department}
              </Typography>
              <Typography variant="caption" color="#64748b">
                Joined {formatDisplayDate(user.joiningDate)} • {user.email}
              </Typography>
            </Box>
          </Box>
          <Chip label={`Teacher Type: ${user.teacherType?.replace(/_/g, ' ') || user.role}`} color="primary" variant="outlined" />
        </CardContent>
      </Card>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Assigned Teaching Responsibilities</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Typography variant="body2"><strong>Assigned Classes:</strong> {user.assignedClassSections.join(', ') || '—'}</Typography>
              <Typography variant="body2"><strong>Class Teacher Of:</strong> {user.classTeacherOf || 'Not Designated'}</Typography>
              <Typography variant="body2"><strong>Assigned Subjects:</strong> {user.assignedSubjectCodes.join(', ') || '—'}</Typography>
              <Typography variant="body2"><strong>Department Scope:</strong> {user.departmentScope || user.department}</Typography>
              <Divider sx={{ my: 1 }} />
              <Typography variant="caption" fontWeight={700} color="#475569">GRANTED PERMISSIONS</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {Object.entries(user.permissions).map(([key, enabled]) => (
                  <Chip
                    key={key}
                    size="small"
                    label={key.replace(/^can/, '')}
                    color={enabled ? 'success' : 'default'}
                    variant={enabled ? 'filled' : 'outlined'}
                  />
                ))}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5 }}>
              <Typography variant="subtitle1" fontWeight={700}>Editable Faculty Details</Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <Alert severity="info" sx={{ mb: 2 }}>
                Employee ID, Designation, Department, and Class Assignments are managed centrally by School Administration.
              </Alert>
              <Box component="form" onSubmit={handleSave} sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <TextField label="Employee ID" size="small" value={user.employeeId} InputProps={{ readOnly: true }} />
                <TextField label="Official Email" size="small" value={user.email} InputProps={{ readOnly: true }} />
                <TextField label="Registered Mobile" size="small" value={mobile} onChange={(e) => setMobile(e.target.value)} />
                <TextField label="Academic Qualification" size="small" value={qualification} onChange={(e) => setQualification(e.target.value)} />
                <Button type="submit" variant="contained" disabled={saving} sx={{ bgcolor: '#0284c7', alignSelf: 'flex-start' }}>
                  {saving ? 'Saving...' : 'Update Permitted Fields'}
                </Button>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
