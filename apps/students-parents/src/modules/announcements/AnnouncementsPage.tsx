import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import {
  CampaignOutlined as NoticeIcon,
  MarkEmailReadOutlined as ReadIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatDateTime } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, ErrorState, LoadingState, useLanguage } from '@xyratech/shared-ui';

export const AnnouncementsPage: React.FC = () => {
  const { bundle, bundleLoading, bundleError, refreshBundle, toggleAnnouncementRead } = usePortal();
  const { t } = useLanguage();
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [readFilter, setReadFilter] = useState<'ALL' | 'UNREAD' | 'READ'>('ALL');

  const filtered = useMemo(() => {
    if (!bundle) return [];
    return bundle.announcements.filter((a) => {
      if (categoryFilter !== 'ALL' && a.category !== categoryFilter) return false;
      if (readFilter === 'UNREAD' && a.isRead) return false;
      if (readFilter === 'READ' && !a.isRead) return false;
      return true;
    });
  }, [bundle, categoryFilter, readFilter]);

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Announcements Found')}
        description="No circulars or school announcements have been issued for your class section yet."
      />
    );
  }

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
          <Typography variant="h5">{t('School Announcements')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Official school circulars, examination notices, and campus updates
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <TextField
            select
            size="small"
            label={t('Category')}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            sx={{ minWidth: 165, bgcolor: '#ffffff' }}
          >
            <MenuItem value="ALL">{t('All Categories')}</MenuItem>
            <MenuItem value="School Notice">School Notice</MenuItem>
            <MenuItem value="Academic">Academic</MenuItem>
            <MenuItem value="Examination">Examination</MenuItem>
            <MenuItem value="Event">Event</MenuItem>
          </TextField>

          <TextField
            select
            size="small"
            label={t('Status')}
            value={readFilter}
            onChange={(e) => setReadFilter(e.target.value as 'ALL' | 'UNREAD' | 'READ')}
            sx={{ minWidth: 140, bgcolor: '#ffffff' }}
          >
            <MenuItem value="ALL">{t('All')}</MenuItem>
            <MenuItem value="UNREAD">{t('Unread')}</MenuItem>
            <MenuItem value="READ">{t('Read')}</MenuItem>
          </TextField>
        </Box>
      </Box>

      {filtered.length === 0 ? (
        <EmptyState
          title={t('No Announcements Found')}
          description="All matching circulars have been filtered out."
          icon={<NoticeIcon />}
        />
      ) : (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {filtered.map((ann) => (
            <Card
              key={ann.id}
              sx={{
                borderColor: ann.isRead ? '#e2e8f0' : '#7dd3fc',
                bgcolor: ann.isRead ? '#ffffff' : '#f0f9ff',
              }}
            >
              <CardContent sx={{ p: 2.5 }}>
                <Box
                  sx={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 1,
                    mb: 1,
                  }}
                >
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Chip size="small" label={ann.category} sx={{ fontWeight: 600 }} />
                    {ann.priority !== 'Normal' && (
                      <Chip
                        size="small"
                        label={ann.priority}
                        color={ann.priority === 'Urgent' ? 'error' : 'warning'}
                        sx={{ fontWeight: 700 }}
                      />
                    )}
                    {!ann.isRead && (
                      <Chip
                        size="small"
                        label="Unread"
                        sx={{ bgcolor: '#0284c7', color: '#ffffff', fontWeight: 700 }}
                      />
                    )}
                  </Box>
                  <Typography variant="caption" color="#64748b">
                    {formatDateTime(ann.publishedAt)}
                  </Typography>
                </Box>

                <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                  {ann.title}
                </Typography>
                <Typography variant="body2" color="#334155" sx={{ mb: 1.5, lineHeight: 1.6 }}>
                  {ann.content}
                </Typography>

                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="caption" color="text.secondary">
                    Published by <strong>{ann.publishedBy}</strong>
                  </Typography>
                  <Button
                    size="small"
                    startIcon={<ReadIcon />}
                    onClick={() => toggleAnnouncementRead(ann.id, !ann.isRead)}
                  >
                    {ann.isRead ? 'Mark Unread' : 'Mark as Read'}
                  </Button>
                </Box>
              </CardContent>
            </Card>
          ))}
        </Box>
      )}
    </Box>
  );
};
