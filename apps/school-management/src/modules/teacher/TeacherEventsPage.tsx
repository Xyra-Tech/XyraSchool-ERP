import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Button,
  Grid,
  Tab,
  Tabs,
  Typography,
} from '@mui/material';
import { EventOutlined as EventIcon, LocationOnOutlined as LocationIcon } from '@mui/icons-material';
import { staffApi } from '@xyratech/api-client/staff';
import { SchoolEventItem } from '@xyratech/shared-types/portal';
import { formatDisplayDate } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, ErrorState, LoadingState } from '@xyratech/shared-ui';

export const TeacherEventsPage: React.FC = () => {
  const [events, setEvents] = useState<SchoolEventItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cat, setCat] = useState('ALL');
  const [selected, setSelected] = useState<SchoolEventItem | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEvents(await staffApi.getEvents());
    } catch (err: any) {
      setError(err?.message || 'Unable to load school calendar');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(
    () => (cat === 'ALL' ? events : events.filter((e) => e.category === cat)),
    [events, cat]
  );

  if (loading && events.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">School Events & Academic Calendar</Typography>
        <Typography variant="body2" color="text.secondary">
          Scheduled holidays, examinations, parent-teacher conferences, sports meets, and cultural programs
        </Typography>
      </Box>

      <Card>
        <Tabs value={cat} onChange={(_, v) => setCat(v)} variant="scrollable" scrollButtons="auto" sx={{ px: 2 }}>
          {['ALL', 'Academic', 'Examination', 'PTM', 'Sports', 'Cultural', 'Holiday'].map((c) => (
            <Tab key={c} value={c} label={c} />
          ))}
        </Tabs>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No Events" description="No school calendar items match this category." />
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map((ev) => (
            <Grid item xs={12} md={6} key={ev.id}>
              <Card sx={{ height: '100%', cursor: 'pointer', '&:hover': { borderColor: '#0284c7' } }} onClick={() => setSelected(ev)}>
                <CardContent sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Chip size="small" label={ev.category} sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }} />
                    <Typography variant="caption" fontWeight={600} color="text.secondary">
                      {formatDisplayDate(ev.date)}
                    </Typography>
                  </Box>
                  <Typography variant="h6" fontWeight={700} gutterBottom>{ev.title}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{ev.description}</Typography>
                  <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', color: '#475569' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <EventIcon sx={{ fontSize: 16 }} />
                      <Typography variant="caption">{ev.timeRange}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <LocationIcon sx={{ fontSize: 16 }} />
                      <Typography variant="caption">{ev.location}</Typography>
                    </Box>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} maxWidth="sm" fullWidth>
        <DialogTitle fontWeight={700}>{selected?.title}</DialogTitle>
        <DialogContent dividers>
          {selected && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
              <Chip size="small" label={selected.category} sx={{ alignSelf: 'flex-start' }} />
              <Typography variant="body2"><strong>Date:</strong> {formatDisplayDate(selected.date)} ({selected.timeRange})</Typography>
              <Typography variant="body2"><strong>Venue:</strong> {selected.location}</Typography>
              <Typography variant="body2">{selected.description}</Typography>
              <Typography variant="body2" color="text.secondary"><strong>Coordinator Notes:</strong> {selected.instructions}</Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};
