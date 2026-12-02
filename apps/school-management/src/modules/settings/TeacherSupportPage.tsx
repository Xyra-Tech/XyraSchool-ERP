import React from 'react';
import { Box, Card, CardContent, Grid, Typography } from '@mui/material';
import { SupportAgentOutlined as SupportIcon, MenuBookOutlined as PolicyIcon } from '@mui/icons-material';
import { useLanguage } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherSupportPage: React.FC = () => {
  const { schoolContext, user } = useStaff();
  const { t } = useLanguage();
  const schoolName = schoolContext?.branding?.displayName || user?.schoolName || 'School';
  const supportEmail = schoolContext?.branding?.email || 'school-helpdesk@xyraschool.edu';
  const supportPhone = schoolContext?.branding?.phone || '—';

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">{t('Help & Faculty Support')}</Typography>
        <Typography variant="body2" color="text.secondary">
          {schoolName} — Academic coordinator desk, ERP technical helpdesk, and marks/attendance policy references
        </Typography>
      </Box>

      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <SupportIcon color="primary" />
                <Typography variant="subtitle1" fontWeight={700}>School ERP & Administration Desk</Typography>
              </Box>
              <Typography variant="body2" gutterBottom><strong>School:</strong> {schoolName}</Typography>
              <Typography variant="body2" gutterBottom><strong>Email:</strong> {supportEmail}</Typography>
              <Typography variant="body2" gutterBottom><strong>Phone:</strong> {supportPhone}</Typography>
              <Typography variant="body2" color="text.secondary">
                Contact the school office desk for class-section mapping updates, exam weightage configuration, or account unlocking.
              </Typography>
            </CardContent>
          </Card>
        </Grid>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <CardContent sx={{ p: 3 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                <PolicyIcon color="secondary" />
                <Typography variant="subtitle1" fontWeight={700}>Academic Compliance Quick Guide</Typography>
              </Box>
              <Typography variant="body2" gutterBottom>1. Daily attendance locks upon submission; corrections require Principal review.</Typography>
              <Typography variant="body2" gutterBottom>2. Examination marks require complete rows before submitting for Principal approval.</Typography>
              <Typography variant="body2">3. Student profiles follow strict RBAC privacy policies excluding billing and medical records.</Typography>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
};
