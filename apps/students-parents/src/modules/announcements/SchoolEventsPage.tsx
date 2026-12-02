import React, { useMemo, useState } from 'react';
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
  Grid,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import {
  EventOutlined as EventIcon,
  LocationOnOutlined as LocationIcon,
  Schedule as TimeIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatDisplayDate } from '@xyratech/shared-utils/portalDataset';
import { SchoolEventItem } from '@xyratech/shared-types/portal';
import { EmptyState, ErrorState, LoadingState, useLanguage } from '@xyratech/shared-ui';

export const SchoolEventsPage: React.FC = () => {
  const { bundle, bundleLoading, bundleError, refreshBundle } = usePortal();
  const { t } = useLanguage();
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [selectedEvent, setSelectedEvent] = useState<SchoolEventItem | null>(null);

  const filtered = useMemo(() => {
    if (!bundle) return [];
    return bundle.events.filter(
      (e) => categoryFilter === 'ALL' || e.category === categoryFilter
    );
  }, [bundle, categoryFilter]);

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No School Events Scheduled')}
        description="No academic calendar events or school programmes scheduled at this time."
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
          <Typography variant="h5">{t('School Events & Academic Calendar')}</Typography>
          <Typography variant="body2" color="text.secondary">
            Upcoming examinations, parent-teacher meetings, cultural programs, and holidays
          </Typography>
        </Box>

        <TextField
          select
          size="small"
          label={t('Category')}
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          sx={{ minWidth: 180, bgcolor: '#ffffff' }}
        >
          <MenuItem value="ALL">{t('All Categories')}</MenuItem>
          <MenuItem value="PTM">PTM</MenuItem>
          <MenuItem value="Examination">Examination</MenuItem>
          <MenuItem value="Academic">Academic</MenuItem>
          <MenuItem value="Sports">Sports</MenuItem>
          <MenuItem value="Holiday">Holiday</MenuItem>
        </TextField>
      </Box>

      {filtered.length === 0 ? (
        <EmptyState
          title={t('No Scheduled Events')}
          description="No school events matched your selected category."
          icon={<EventIcon />}
        />
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map((evt) => (
            <Grid item xs={12} md={6} key={evt.id}>
              <Card
                onClick={() => setSelectedEvent(evt)}
                sx={{
                  height: '100%',
                  cursor: 'pointer',
                  '&:hover': { borderColor: '#0284c7' },
                }}
              >
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Chip
                      size="small"
                      label={evt.category}
                      sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }}
                    />
                    <Typography variant="caption" fontWeight={700} color="#0f172a">
                      {formatDisplayDate(evt.date)}
                    </Typography>
                  </Box>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    {evt.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {evt.description}
                  </Typography>
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', color: '#64748b' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <TimeIcon sx={{ fontSize: 16 }} />
                      <Typography variant="caption">{evt.timeRange}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <LocationIcon sx={{ fontSize: 16 }} />
                      <Typography variant="caption">{evt.location}</Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle fontWeight={700}>{selectedEvent?.title}</DialogTitle>
        <DialogContent dividers>
          {selectedEvent && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              <Chip
                size="small"
                label={`${selectedEvent.category} • ${formatDisplayDate(selectedEvent.date)} (${selectedEvent.timeRange})`}
                sx={{ alignSelf: 'flex-start', bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}
              />
              <Typography variant="body2">
                <strong>Venue / Location:</strong> {selectedEvent.location}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {selectedEvent.description}
              </Typography>
              <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #e2e8f0' }}>
                <Typography variant="caption" fontWeight={700} color="#475569" display="block">
                  IMPORTANT INSTRUCTIONS
                </Typography>
                <Typography variant="body2">{selectedEvent.instructions}</Typography>
              </Box>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2.5, py: 1.5 }}>
          <Button onClick={() => setSelectedEvent(null)} variant="contained" sx={{ bgcolor: '#0284c7' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
