import React, { useMemo, useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Divider,
  Grid,
  LinearProgress,
  Typography,
} from '@mui/material';
import {
  PercentOutlined as PercentIcon,
  WorkspacePremiumOutlined as GradeIcon,
  EmojiEventsOutlined as RankIcon,
  TrendingUpOutlined as TrendIcon,
  DescriptionOutlined as ReportIcon,
} from '@mui/icons-material';
import { usePortal } from '../../app/providers/PortalProvider';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { ExamResultRecord, SubjectExamMark } from '@xyratech/shared-types/portal';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  MetricCard,
  PortalDataTable,
  ReportCardDialog,
  StatusBadge,
  TableColumn,
  useLanguage,
} from '@xyratech/shared-ui';

export const ExaminationsPage: React.FC<{
  mode?: 'examinations' | 'results' | 'progress' | 'report-cards';
}> = ({ mode = 'examinations' }) => {
  const { t } = useLanguage();
  const { bundle, bundleLoading, bundleError, refreshBundle, notify, schoolContext } = usePortal();
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [reportModalExam, setReportModalExam] = useState<ExamResultRecord | null>(null);

  const exams = useMemo(() => {
    if (!bundle) return [];
    return [...bundle.examinations].sort(
      (a, b) => new Date(b.examDate).getTime() - new Date(a.examDate).getTime()
    );
  }, [bundle]);

  if (bundleLoading && !bundle) return <LoadingState lines={3} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!bundle) {
    return (
      <EmptyState
        title="No Examination Results Published"
        description="No examination schedules or published results found for this account yet."
      />
    );
  }

  if (exams.length === 0) {
    return (
      <EmptyState
        title="No Examination Results Published"
        description="Once term evaluations are published, marksheets and report cards will appear here."
        icon={<ReportIcon />}
      />
    );
  }

  const activeExam = exams.find((e) => e.id === selectedExamId) || exams[0];
  const chronological = [...exams].reverse();

  const pageTitles: Record<typeof mode, string> = {
    examinations: 'Examinations & Results',
    results: 'Examination Results',
    progress: 'Academic Progress',
    'report-cards': 'Report Cards',
  };

  const examColumns: TableColumn<ExamResultRecord>[] = [
    {
      id: 'examName',
      label: 'Examination',
      sortValue: (e) => e.examName,
      render: (e) => (
        <Typography variant="body2" fontWeight={e.id === activeExam.id ? 700 : 600} color={e.id === activeExam.id ? '#0284c7' : '#0f172a'}>
          {e.examName}
        </Typography>
      ),
    },
    { id: 'academicYear', label: 'Academic Year', render: (e) => e.academicYear },
    { id: 'examDate', label: 'Date', sortValue: (e) => e.examDate, render: (e) => formatShortDate(e.examDate) },
    { id: 'marks', label: 'Marks', align: 'right', render: (e) => `${e.obtainedMarks} / ${e.totalMarks}` },
    { id: 'percentage', label: 'Percentage', align: 'right', sortValue: (e) => e.percentage, render: (e) => <strong>{e.percentage}%</strong> },
    { id: 'grade', label: 'Grade', render: (e) => <Chip size="small" label={e.grade} sx={{ fontWeight: 700, bgcolor: '#e0f2fe', color: '#0369a1' }} /> },
    { id: 'resultStatus', label: 'Result', render: (e) => <StatusBadge status={e.resultStatus} /> },
    {
      id: 'actions',
      label: 'Report Card',
      align: 'right',
      render: (e) => (
        <Button
          size="small"
          startIcon={<ReportIcon fontSize="small" />}
          onClick={(ev) => {
            ev.stopPropagation();
            setReportModalExam(e);
          }}
        >
          View / Download
        </Button>
      ),
    },
  ];

  const subjectColumns: TableColumn<SubjectExamMark>[] = [
    {
      id: 'subjectName',
      label: 'Subject',
      sortValue: (s) => s.subjectName,
      render: (s) => (
        <Box>
          <Typography variant="body2" fontWeight={600}>{s.subjectName}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
            {s.subjectCode}
          </Typography>
        </Box>
      ),
    },
    {
      id: 'theory',
      label: 'Theory Marks',
      align: 'right',
      render: (s) => `${s.theoryObtained} / ${s.theoryMax}`,
    },
    {
      id: 'practical',
      label: 'Practical Marks',
      align: 'right',
      render: (s) => `${s.practicalObtained} / ${s.practicalMax}`,
    },
    {
      id: 'total',
      label: 'Total Marks',
      align: 'right',
      sortValue: (s) => s.totalObtained,
      render: (s) => <strong>{s.totalObtained} / {s.totalMax}</strong>,
    },
    {
      id: 'grade',
      label: 'Grade',
      render: (s) => <Chip size="small" label={s.grade} sx={{ fontWeight: 700, bgcolor: '#ecfdf5', color: '#065f46' }} />,
    },
    { id: 'remarks', label: 'Teacher Remarks', render: (s) => s.remarks },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box>
        <Typography variant="h5">
          {pageTitles[mode]} — {bundle.student.fullName}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Theory & practical subject marks, historical performance trend, and downloadable report cards
        </Typography>
      </Box>

      {/* Top Metrics */}
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Latest Percentage"
            value={`${activeExam.percentage}%`}
            subtext={activeExam.examName}
            icon={<PercentIcon fontSize="small" />}
            tone="azure"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Grade & Standing"
            value={activeExam.grade}
            subtext={activeExam.resultStatus}
            icon={<GradeIcon fontSize="small" />}
            tone="emerald"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Total Marks"
            value={`${activeExam.obtainedMarks} / ${activeExam.totalMarks}`}
            subtext={`${activeExam.subjects.length} evaluated subjects`}
            icon={<ReportIcon fontSize="small" />}
            tone="neutral"
          />
        </Grid>
        <Grid item xs={12} sm={6} md={3}>
          <MetricCard
            label="Class Rank"
            value={activeExam.classRank ? `#${activeExam.classRank}` : 'N/A'}
            subtext={`${bundle.student.className} – Section ${bundle.student.section}`}
            icon={<RankIcon fontSize="small" />}
            tone="emerald"
          />
        </Grid>
      </Grid>

      {/* Academic Progress Trend (when >=2 exams exist) */}
      {(mode === 'progress' || chronological.length >= 2) && (
        <Card>
          <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <TrendIcon sx={{ color: '#0284c7' }} />
            <Typography variant="subtitle1" fontWeight={700}>
              Academic Progress Across Examinations
            </Typography>
          </Box>
          <Divider />
          <CardContent sx={{ p: 2.5 }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {chronological.map((ex) => (
                <Box key={ex.id}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.4 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {ex.examName} ({ex.academicYear})
                    </Typography>
                    <Typography variant="body2" fontWeight={700} color="#0284c7">
                      {ex.percentage}% • {ex.obtainedMarks}/{ex.totalMarks}
                    </Typography>
                  </Box>
                  <LinearProgress
                    variant="determinate"
                    value={ex.percentage}
                    sx={{ height: 9, borderRadius: 1, bgcolor: '#f1f5f9' }}
                  />
                </Box>
              ))}
            </Box>
          </CardContent>
        </Card>
      )}

      {/* Examination History */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.5 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Examination History & Report Cards
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Select any examination row to inspect theory & practical marks below
          </Typography>
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5 }}>
          <PortalDataTable
            rows={exams}
            columns={examColumns}
            getRowId={(e) => e.id}
            searchPlaceholder="Search examination..."
            searchText={(e) => `${e.examName} ${e.academicYear} ${e.grade}`}
            onRowClick={(row) => setSelectedExamId(row.id)}
          />
        </CardContent>
      </Card>

      {/* Subject-wise Breakdown (Theory + Practical) */}
      {mode !== 'report-cards' && (
        <Card>
          <Box
            sx={{
              px: 2.5,
              py: 1.5,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 1,
            }}
          >
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>
                Subject-wise Marks — {activeExam.examName}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Theory, practical, total marks, and teacher remarks
              </Typography>
            </Box>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ReportIcon />}
              onClick={() => setReportModalExam(activeExam)}
            >
              Preview Report Card
            </Button>
          </Box>
          <Divider />
          <CardContent sx={{ p: 2.5 }}>
            <PortalDataTable
              rows={activeExam.subjects}
              columns={subjectColumns}
              getRowId={(s) => s.subjectCode}
              searchPlaceholder="Search subject..."
              searchText={(s) => `${s.subjectName} ${s.subjectCode} ${s.remarks}`}
              rowsPerPageDefault={10}
            />
          </CardContent>
        </Card>
      )}

      <ReportCardDialog
        open={Boolean(reportModalExam)}
        exam={reportModalExam}
        student={bundle.student}
        branding={schoolContext?.branding}
        onClose={() => setReportModalExam(null)}
        onDownloaded={(name) => notify(`Downloaded report card for ${name}.`, 'success')}
      />
    </Box>
  );
};
