import React, { useMemo, useState } from 'react';
import { Box, Button, Card, CardContent, Chip, Tab, Tabs, Typography } from '@mui/material';
import { DoneAll as MarkAllIcon, ArrowForward as GoIcon } from '@mui/icons-material';
import { useNavigate } from 'react-router-dom';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { EmptyState } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherNotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { notifications, markNotificationRead, markAllNotificationsRead } = useStaff();
  const [catFilter, setCatFilter] = useState<string>('ALL');

  const filtered = useMemo(
    () =>
      catFilter === 'ALL'
        ? notifications
        : notifications.filter((n) => n.category === catFilter),
    [notifications, catFilter]
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">Notifications Center</Typography>
          <Typography variant="body2" color="text.secondary">
            Timetable alerts, attendance & marks reminders, assignment submissions, and school messages
          </Typography>
        </Box>
        <Button size="small" variant="outlined" startIcon={<MarkAllIcon />} onClick={markAllNotificationsRead}>
          Mark All Read
        </Button>
      </Box>

      <Card>
        <Tabs
          value={catFilter}
          onChange={(_, v) => setCatFilter(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ px: 2, borderBottom: '1px solid #e2e8f0' }}
        >
          {['ALL', 'Attendance', 'Assignments', 'Examinations', 'Timetable', 'Announcements', 'Administration'].map(
            (cat) => (
              <Tab key={cat} value={cat} label={cat} />
            )
          )}
        </Tabs>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No Notifications" description="You have no notifications in this category." />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          {filtered.map((n) => (
            <Card key={n.id} sx={{ bgcolor: n.isRead ? '#ffffff' : '#f0f9ff' }}>
              <CardContent sx={{ p: 2.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
                <Box>
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 0.5 }}>
                    <Chip size="small" label={n.category} sx={{ fontWeight: 700 }} />
                    {!n.isRead && <Chip size="small" color="primary" label="Unread" />}
                    <Typography variant="caption" color="text.secondary">{formatDateTime(n.createdAt)}</Typography>
                  </Box>
                  <Typography variant="subtitle2" fontWeight={700}>{n.title}</Typography>
                  <Typography variant="body2" color="text.secondary">{n.message}</Typography>
                </Box>
                <Button
                  size="small"
                  variant="outlined"
                  endIcon={<GoIcon />}
                  onClick={async () => {
                    await markNotificationRead(n.id);
                    navigate(n.targetRoute);
                  }}
                >
                  Open
                </Button>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
};
