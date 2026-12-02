import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  InputAdornment,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material';
import {
  DownloadOutlined as DownloadIcon,
  DescriptionOutlined as FileIcon,
  Search as SearchIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { LearningResourceItem } from '@xyratech/shared-types/portal';
import { EmptyState, ErrorState, LoadingState, useLanguage } from '@xyratech/shared-ui';

export const LearningResourcesPage: React.FC = () => {
  const { bundle, bundleLoading, bundleError, refreshBundle, notify, schoolContext } = usePortal();
  const { t } = useLanguage();
  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const subjects = useMemo(() => {
    if (!bundle) return [];
    return Array.from(new Set(bundle.resources.map((r) => r.subjectName)));
  }, [bundle]);

  const filtered = useMemo(() => {
    if (!bundle) return [];
    return bundle.resources.filter((r) => {
      if (subjectFilter !== 'ALL' && r.subjectName !== subjectFilter) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return `${r.title} ${r.subjectName} ${r.uploadedBy} ${r.description}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [bundle, subjectFilter, search]);

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title={t('No Learning Resources Available')}
        description="No syllabus material, study notes, or recorded resources have been uploaded for your subjects yet."
      />
    );
  }

  const handleDownload = (res: LearningResourceItem) => {
    const schoolTitle = schoolContext?.branding?.displayName || 'School';
    const content = [
      `${schoolTitle.toUpperCase()} — ${t('Learning Resources').toUpperCase()}`,
      '=======================================',
      `Title:       ${res.title}`,
      `${t('Subject')}:     ${res.subjectName} (${res.subjectCode})`,
      `Type:        ${res.resourceType}`,
      `Uploaded By: ${res.uploadedBy} on ${formatShortDate(res.uploadedAt)}`,
      '---------------------------------------',
      res.description,
    ].join('\n');

    const blob = new Blob([`\uFEFF${content}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${res.subjectCode}_${res.title.replace(/\s+/g, '_')}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Downloaded "${res.title}".`, 'success');
  };

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">
          {t('Learning Resources')} — {bundle.student.className} {bundle.student.section}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Subject-wise PDF study notes, question banks, and teacher-uploaded reference materials
        </Typography>
      </Box>

      <Card>
        <CardContent sx={{ p: 2, display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          <TextField
            size="small"
            placeholder="Search study materials..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            InputProps={{
              startAdornment: (
                <InputAdornment position="start">
                  <SearchIcon sx={{ fontSize: 18, color: '#64748b' }} />
                </InputAdornment>
              ),
            }}
            sx={{ minWidth: { xs: '100%', sm: 260 }, flex: 1 }}
          />
          <TextField
            select
            size="small"
            label={t('Subject')}
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="ALL">{t('All Subjects')}</MenuItem>
            {subjects.map((sub) => (
              <MenuItem key={sub} value={sub}>
                {sub}
              </MenuItem>
            ))}
          </TextField>
        </CardContent>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title="No Learning Materials Found"
          description="No study resources matched your subject filter or search query."
          icon={<FileIcon />}
        />
      ) : (
        <Grid container spacing={2.5}>
          {filtered.map((res) => (
            <Grid item xs={12} md={6} key={res.id}>
              <Card sx={{ height: '100%', display: 'flex', flexDirection: 'column' }}>
                <CardContent sx={{ p: 2.5, flex: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                    <Chip
                      size="small"
                      label={res.subjectName}
                      sx={{ bgcolor: '#e0f2fe', color: '#0369a1', fontWeight: 600 }}
                    />
                    <Chip size="small" label={res.resourceType} sx={{ bgcolor: '#f1f5f9', fontWeight: 600 }} />
                  </Box>
                  <Typography variant="subtitle1" fontWeight={700} gutterBottom>
                    {res.title}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                    {res.description}
                  </Typography>
                  <Typography variant="caption" color="#64748b">
                    Uploaded by <strong>{res.uploadedBy}</strong> on {formatShortDate(res.uploadedAt)} •{' '}
                    {res.fileSize}
                  </Typography>
                </CardContent>
                <Divider />
                <Box sx={{ px: 2.5, py: 1.35, display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<DownloadIcon />}
                    onClick={() => handleDownload(res)}
                  >
                    Download Material
                  </Button>
                </Box>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  );
};
