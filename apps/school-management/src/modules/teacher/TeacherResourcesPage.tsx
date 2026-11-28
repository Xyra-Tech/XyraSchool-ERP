import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Grid,
  InputAdornment,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import { DownloadOutlined as DownloadIcon, Search as SearchIcon } from '@mui/icons-material';
import { useSearchParams } from 'react-router-dom';
import { staffApi } from '@xyratech/api-client/staff';
import { TeacherLearningResource } from '@xyratech/shared-types/staff';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, ErrorState, LoadingState } from '@xyratech/shared-ui';
import { useStaff } from '../../app/providers/StaffProvider';

export const TeacherResourcesPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { notify } = useStaff();
  const [resources, setResources] = useState<TeacherLearningResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [subjectFilter, setSubjectFilter] = useState<string>(searchParams.get('subject') || 'ALL');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setResources(await staffApi.getResources());
    } catch (err: any) {
      setError(err?.message || 'Unable to load teaching resources');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const subjects = useMemo(() => Array.from(new Set(resources.map((r) => r.subjectCode))), [resources]);

  const filtered = useMemo(
    () =>
      resources.filter((r) => {
        if (subjectFilter !== 'ALL' && r.subjectCode !== subjectFilter) return false;
        if (categoryFilter !== 'ALL' && r.category !== categoryFilter) return false;
        if (query.trim()) {
          const q = query.trim().toLowerCase();
          return (
            r.title.toLowerCase().includes(q) ||
            r.subjectName.toLowerCase().includes(q) ||
            r.description.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    [resources, subjectFilter, categoryFilter, query]
  );

  const handleDownload = (res: TeacherLearningResource) => {
    const content = [
      `XYRATECH PUBLIC ACADEMY — TEACHING MATERIAL`,
      `Title:       ${res.title}`,
      `Subject:     ${res.subjectName} (${res.subjectCode}) — Class ${res.classSectionId}`,
      `Category:    ${res.category} (${res.resourceType})`,
      `Uploaded By: ${res.uploadedBy} (${res.uploadedAt})`,
      ``,
      res.description,
    ].join('\n');
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${res.subjectCode}_${res.title.replace(/\s+/g, '_')}.txt`;
    link.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded "${res.title}".`, 'success');
  };

  if (loading && resources.length === 0) return <LoadingState lines={3} />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">Learning & Teaching Resources</Typography>
        <Typography variant="body2" color="text.secondary">
          Lesson plans, PDF worksheets, lab guides, and question banks mapped to your assigned subjects
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          <TextField
            size="small"
            placeholder="Search materials..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18 }} />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: { xs: '100%', sm: 240 } }}
          />
          <TextField
            select
            size="small"
            label="Subject"
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="ALL">All Subjects</MenuItem>
            {subjects.map((code) => (
              <MenuItem key={code} value={code}>{code}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="ALL">All Categories</MenuItem>
            {['Lesson Plan', 'Worksheet', 'Reference Notes', 'Lab Guide', 'Question Bank'].map((c) => (
              <MenuItem key={c} value={c}>{c}</MenuItem>
            ))}
          </TextField>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState title="No Materials Found" description="Adjust your search or subject filter." />
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map((res) => (
            <Grid item xs={12} md={6} key={res.id}>
              <Card sx={{ height: '100%' }}>
                <CardContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', height: '100%', justifyContent: 'space-between', gap: 1.5 }}>
                  <Box>
                    <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
                      <Chip size="small" label={res.category} sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 700 }} />
                      <Chip size="small" variant="outlined" label={`${res.subjectCode} • Class ${res.classSectionId}`} />
                    </Box>
                    <Typography variant="subtitle1" fontWeight={700} gutterBottom>{res.title}</Typography>
                    <Typography variant="body2" color="text.secondary">{res.description}</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1, borderTop: '1px solid #f1f5f9' }}>
                    <Typography variant="caption" color="text.secondary">
                      {res.fileSize} • {formatShortDate(res.uploadedAt)}
                    </Typography>
                    <Button size="small" variant="outlined" startIcon={<DownloadIcon />} onClick={() => handleDownload(res)}>
                      Download
                    </Button>
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};
