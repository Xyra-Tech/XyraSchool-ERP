import React, { useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  MenuItem,
  Paper,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TableSortLabel,
  TextField,
  Typography,
} from '@mui/material';
import {
  CheckCircleOutline as OkIcon,
  Schedule as PendingIcon,
  ErrorOutline as WarnIcon,
  CancelOutlined as BadIcon,
  LockOutlined as LockIcon,
  Search as SearchIcon,
  PrintOutlined as PrintIcon,
  DownloadOutlined as DownloadIcon,
  Refresh as RetryIcon,
} from '@mui/icons-material';
import { ExamResultRecord, PermittedStudentProfile } from '@xyratech/shared-types/portal';
import { formatShortDate } from '@xyratech/shared-utils/portalDataset';
import { useLanguage } from './i18n';

export interface SchoolPrintBranding {
  displayName?: string;
  logoUrl?: string | null;
  addressLine?: string;
  city?: string;
  phone?: string;
  website?: string | null;
  platformAttribution?: string;
}

// ------------------------------------------------------------------------------
// Metric Card
// ------------------------------------------------------------------------------
export interface MetricCardProps {
  label: string;
  value: string | number;
  subtext: string;
  icon: React.ReactNode;
  tone?: 'azure' | 'emerald' | 'amber' | 'rose' | 'neutral';
  onClick?: () => void;
}

const TONE_STYLES: Record<
  NonNullable<MetricCardProps['tone']>,
  { bg: string; color: string; val: string }
> = {
  azure: { bg: '#e0f2fe', color: '#0284c7', val: '#0369a1' },
  emerald: { bg: '#d1fae5', color: '#059669', val: '#065f46' },
  amber: { bg: '#fef3c7', color: '#d97706', val: '#92400e' },
  rose: { bg: '#fee2e2', color: '#dc2626', val: '#991b1b' },
  neutral: { bg: '#f1f5f9', color: '#475569', val: '#0f172a' },
};

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  subtext,
  icon,
  tone = 'azure',
  onClick,
}) => {
  const { t } = useLanguage();
  const toneStyle = TONE_STYLES[tone];
  return (
    <Card
      onClick={onClick}
      sx={{
        height: '100%',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'border-color 0.15s ease',
        '&:hover': onClick ? { borderColor: '#0284c7' } : undefined,
      }}
    >
      <CardContent sx={{ p: 2.25, '&:last-child': { pb: 2.25 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1.5 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography
              variant="caption"
              sx={{
                display: 'block',
                color: '#64748b',
                fontWeight: 600,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                fontSize: '0.7rem',
                mb: 0.5,
              }}
            >
              {t(label)}
            </Typography>
            <Typography variant="h5" fontWeight={700} sx={{ color: toneStyle.val, mb: 0.25 }}>
              {value}
            </Typography>
            <Typography variant="caption" color="#64748b">
              {t(subtext)}
            </Typography>
          </Box>
          <Box
            aria-hidden="true"
            sx={{
              width: 38,
              height: 38,
              borderRadius: 2,
              bgcolor: toneStyle.bg,
              color: toneStyle.color,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        </Box>
      </CardContent>
    </Card>
  );
};

// ------------------------------------------------------------------------------
// Status Badge (Accessible icon + text + subtle tone)
// ------------------------------------------------------------------------------
const STATUS_STYLES: Record<string, { bg: string; color: string; icon: React.ReactElement }> = {
  ACTIVE: { bg: '#ecfdf5', color: '#065f46', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  PAID: { bg: '#ecfdf5', color: '#065f46', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  PASS: { bg: '#ecfdf5', color: '#065f46', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  DISTINCTION: { bg: '#e0f2fe', color: '#0369a1', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  GRADED: { bg: '#ecfdf5', color: '#065f46', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  SUBMITTED: { bg: '#e0f2fe', color: '#0369a1', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  DELIVERED: { bg: '#ecfdf5', color: '#065f46', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  READ: { bg: '#e0f2fe', color: '#0369a1', icon: <OkIcon sx={{ fontSize: 15 }} /> },
  SENT: { bg: '#f1f5f9', color: '#475569', icon: <PendingIcon sx={{ fontSize: 15 }} /> },
  PENDING: { bg: '#fffbeb', color: '#92400e', icon: <PendingIcon sx={{ fontSize: 15 }} /> },
  PARTIAL: { bg: '#fffbeb', color: '#92400e', icon: <PendingIcon sx={{ fontSize: 15 }} /> },
  DUE: { bg: '#fff7ed', color: '#9a3412', icon: <WarnIcon sx={{ fontSize: 15 }} /> },
  UPCOMING: { bg: '#f1f5f9', color: '#475569', icon: <PendingIcon sx={{ fontSize: 15 }} /> },
  OVERDUE: { bg: '#fef2f2', color: '#991b1b', icon: <BadIcon sx={{ fontSize: 15 }} /> },
  FAILED: { bg: '#fef2f2', color: '#991b1b', icon: <BadIcon sx={{ fontSize: 15 }} /> },
  FAIL: { bg: '#fef2f2', color: '#991b1b', icon: <BadIcon sx={{ fontSize: 15 }} /> },
  EXEMPT: { bg: '#f1f5f9', color: '#475569', icon: <PendingIcon sx={{ fontSize: 15 }} /> },
  INACTIVE: { bg: '#f1f5f9', color: '#475569', icon: <PendingIcon sx={{ fontSize: 15 }} /> },
  TRANSFERRED: { bg: '#fffbeb', color: '#92400e', icon: <WarnIcon sx={{ fontSize: 15 }} /> },
};

export const StatusBadge: React.FC<{ status: string; size?: 'small' | 'medium' }> = ({
  status,
  size = 'small',
}) => {
  const { t } = useLanguage();
  const key = status.toUpperCase();
  const st = STATUS_STYLES[key] || {
    bg: '#f1f5f9',
    color: '#334155',
    icon: <PendingIcon sx={{ fontSize: 15 }} />,
  };
  const titleCase = status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
  const translatedLabel = t(status) !== status ? t(status) : t(titleCase) !== titleCase ? t(titleCase) : status;

  return (
    <Chip
      size={size}
      icon={st.icon}
      label={translatedLabel}
      sx={{
        bgcolor: st.bg,
        color: st.color,
        fontWeight: 600,
        fontSize: size === 'small' ? '0.74rem' : '0.8rem',
        '& .MuiChip-icon': { color: st.color, ml: 0.75 },
      }}
    />
  );
};

// ------------------------------------------------------------------------------
// Reusable Searchable / Sortable / Paginated Table
// ------------------------------------------------------------------------------
export interface TableColumn<T> {
  id: string;
  label: string;
  align?: 'left' | 'right' | 'center';
  sortValue?: (row: T) => string | number;
  render: (row: T) => React.ReactNode;
}

export interface PortalDataTableProps<T> {
  rows: T[];
  columns: TableColumn<T>[];
  getRowId: (row: T) => string;
  searchPlaceholder?: string;
  searchText?: (row: T) => string;
  filterLabel?: string;
  filterOptions?: Array<{ label: string; value: string }>;
  filterValue?: (row: T) => string;
  rowsPerPageDefault?: number;
  emptyTitle?: string;
  emptyDescription?: string;
  onRowClick?: (row: T) => void;
  toolbarExtra?: React.ReactNode;
}

export function PortalDataTable<T>({
  rows,
  columns,
  getRowId,
  searchPlaceholder = 'Search...',
  searchText,
  filterLabel = 'Filter',
  filterOptions,
  filterValue,
  rowsPerPageDefault = 8,
  emptyTitle = 'No records found',
  emptyDescription = 'Try adjusting your search or filter.',
  onRowClick,
  toolbarExtra,
}: PortalDataTableProps<T>) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [sortCol, setSortCol] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(rowsPerPageDefault);

  const processed = useMemo(() => {
    let list = [...rows];
    if (search.trim() && searchText) {
      const q = search.trim().toLowerCase();
      list = list.filter((r) => searchText(r).toLowerCase().includes(q));
    }
    if (filter !== 'ALL' && filterValue) {
      list = list.filter((r) => filterValue(r) === filter);
    }
    if (sortCol) {
      const col = columns.find((c) => c.id === sortCol);
      if (col?.sortValue) {
        const getter = col.sortValue;
        list.sort((a, b) => {
          const va = getter(a);
          const vb = getter(b);
          if (typeof va === 'number' && typeof vb === 'number') {
            return sortDir === 'asc' ? va - vb : vb - va;
          }
          const cmp = String(va).localeCompare(String(vb));
          return sortDir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return list;
  }, [rows, search, searchText, filter, filterValue, sortCol, sortDir, columns]);

  const paginated = useMemo(
    () => processed.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage),
    [processed, page, rowsPerPage]
  );

  return (
    <Box>
      {(searchText || filterOptions || toolbarExtra) && (
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1.5,
            mb: 2,
          }}
        >
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, flex: 1 }}>
            {searchText && (
              <TextField
                size="small"
                placeholder={t(searchPlaceholder)}
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(0);
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon sx={{ fontSize: 18, color: '#64748b' }} />
                    </InputAdornment>
                  ),
                }}
                sx={{ minWidth: { xs: '100%', sm: 240 }, bgcolor: '#ffffff' }}
              />
            )}
            {filterOptions && (
              <TextField
                select
                size="small"
                label={t(filterLabel)}
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(0);
                }}
                sx={{ minWidth: { xs: '100%', sm: 165 }, bgcolor: '#ffffff' }}
              >
                <MenuItem value="ALL">{t('All')}</MenuItem>
                {filterOptions.map((o) => (
                  <MenuItem key={o.value} value={o.value}>
                    {t(o.label)}
                  </MenuItem>
                ))}
              </TextField>
            )}
          </Box>
          {toolbarExtra}
        </Box>
      )}

      <TableContainer
        component={Paper}
        elevation={0}
        sx={{ border: '1px solid #e2e8f0', borderRadius: 2, overflowX: 'auto' }}
      >
        <Table size="small" sx={{ minWidth: 600 }}>
          <TableHead sx={{ bgcolor: '#f8fafc' }}>
            <TableRow>
              {columns.map((col) => (
                <TableCell
                  key={col.id}
                  align={col.align || 'left'}
                  sx={{
                    fontWeight: 600,
                    color: '#475569',
                    fontSize: '0.76rem',
                    textTransform: 'uppercase',
                    py: 1.35,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {col.sortValue ? (
                    <TableSortLabel
                      active={sortCol === col.id}
                      direction={sortCol === col.id ? sortDir : 'asc'}
                      onClick={() => {
                        if (sortCol === col.id) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                        else {
                          setSortCol(col.id);
                          setSortDir('asc');
                        }
                      }}
                    >
                      {t(col.label)}
                    </TableSortLabel>
                  ) : (
                    t(col.label)
                  )}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {paginated.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} sx={{ py: 5, textAlign: 'center' }}>
                  <Typography variant="subtitle2" fontWeight={600}>
                    {t(emptyTitle)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {t(emptyDescription)}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              paginated.map((row) => (
                <TableRow
                  key={getRowId(row)}
                  hover
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  sx={{ cursor: onRowClick ? 'pointer' : 'default' }}
                >
                  {columns.map((col) => (
                    <TableCell key={col.id} align={col.align || 'left'} sx={{ py: 1.35 }}>
                      {col.render(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {processed.length > rowsPerPageDefault && (
        <TablePagination
          component="div"
          count={processed.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => {
            setRowsPerPage(parseInt(e.target.value, 10));
            setPage(0);
          }}
          rowsPerPageOptions={[5, 8, 15, 25]}
          labelRowsPerPage={t('Rows per page')}
        />
      )}
    </Box>
  );
}

// ------------------------------------------------------------------------------
// Loading, Empty, Error & Access Denied States
// ------------------------------------------------------------------------------
export const LoadingState: React.FC<{ lines?: number }> = ({ lines = 3 }) => (
  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
    <Skeleton variant="rounded" height={64} />
    {Array.from({ length: lines }).map((_, idx) => (
      <Skeleton key={idx} variant="rounded" height={140} />
    ))}
  </Box>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  icon?: React.ReactNode;
  action?: React.ReactNode;
}> = ({ title, description, icon, action }) => (
  <Card>
    <CardContent sx={{ py: 6, px: 3, textAlign: 'center', maxWidth: 480, mx: 'auto' }}>
      {icon && (
        <Box
          sx={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            bgcolor: '#f1f5f9',
            color: '#475569',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 2,
          }}
        >
          {icon}
        </Box>
      )}
      <Typography variant="h6" gutterBottom>
        {title}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: action ? 2.5 : 0 }}>
        {description}
      </Typography>
      {action}
    </CardContent>
  </Card>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({
  message,
  onRetry,
}) => {
  const { t } = useLanguage();
  return (
    <Alert
      severity="error"
      action={
        onRetry ? (
          <Button color="inherit" size="small" startIcon={<RetryIcon />} onClick={onRetry}>
            {t('Retry')}
          </Button>
        ) : undefined
      }
    >
      {t(message)}
    </Alert>
  );
};

export const AccessDeniedState: React.FC<{
  title?: string;
  message: string;
}> = ({ title = 'Access Restricted', message }) => {
  const { t } = useLanguage();
  return (
    <Card>
      <CardContent sx={{ py: 6, px: 3, textAlign: 'center', maxWidth: 500, mx: 'auto' }}>
        <Box
          sx={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            bgcolor: '#fef2f2',
            color: '#b91c1c',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            mb: 2,
          }}
        >
          <LockIcon />
        </Box>
        <Typography variant="h6" gutterBottom>
          {t(title)}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {t(message)}
        </Typography>
      </CardContent>
    </Card>
  );
};

// ------------------------------------------------------------------------------
// Shared Report Card Preview & Download Modal (School-Branded + Bilingual)
// ------------------------------------------------------------------------------
export const ReportCardDialog: React.FC<{
  open: boolean;
  exam: ExamResultRecord | null;
  student: PermittedStudentProfile;
  branding?: SchoolPrintBranding | null;
  onClose: () => void;
  onDownloaded?: (examName: string) => void;
}> = ({ open, exam, student, branding, onClose, onDownloaded }) => {
  const { t } = useLanguage();
  if (!exam) return null;

  const schoolHeading = branding?.displayName || t('School Academic Report');
  const attribution = branding?.platformAttribution || 'Powered by XyraTech School ERP';

  const handleDownload = () => {
    const lines = [
      `${schoolHeading} — ${t('Report Card')}`,
      branding?.addressLine ? `${branding.addressLine}${branding.city ? `, ${branding.city}` : ''}${branding.phone ? ` | ${branding.phone}` : ''}` : '',
      '======================================================',
      `${t('Student Name')}:    ${student.fullName}`,
      `${t('Admission Number')}: ${student.admissionNumber} | Roll No.: ${student.rollNumber}`,
      `${t('Class')} & ${t('Section')}: ${student.className} - ${student.section} (${exam.academicYear})`,
      `${t('Examination')}:     ${exam.examName} (${formatShortDate(exam.examDate)})`,
      '------------------------------------------------------',
      ...exam.subjects.map(
        (s) =>
          `${s.subjectCode} | ${s.subjectName.padEnd(24)} | ${t('Theory')} ${s.theoryObtained}/${s.theoryMax} | ${t('Practical')} ${s.practicalObtained}/${s.practicalMax} | ${t('Total')} ${s.totalObtained}/${s.totalMax} | ${t('Grade')} ${s.grade}`
      ),
      '------------------------------------------------------',
      `Aggregate:       ${exam.obtainedMarks}/${exam.totalMarks} (${exam.percentage}% | ${t('Grade')} ${exam.grade})`,
      `Result Status:   ${exam.resultStatus}${exam.classRank ? ` | Class Rank #${exam.classRank}` : ''}`,
      `${t('CLASS TEACHER REMARKS')}: ${exam.classTeacherRemarks}`,
      '======================================================',
      attribution,
    ]
      .filter(Boolean)
      .join('\n');

    const blob = new Blob([`\uFEFF${lines}`], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${student.admissionNumber}_${exam.examName.replace(/\s+/g, '_')}_ReportCard.txt`;
    link.click();
    URL.revokeObjectURL(url);
    onDownloaded?.(exam.examName);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle fontWeight={700}>{t('Report Card')} — {exam.examName}</DialogTitle>
      <DialogContent dividers>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            flexWrap: 'wrap',
            gap: 2,
            mb: 2.5,
          }}
        >
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            {branding?.logoUrl && (
              <img
                src={branding.logoUrl}
                alt={schoolHeading}
                style={{ width: 42, height: 42, objectFit: 'contain', borderRadius: 6 }}
              />
            )}
            <Box>
              <Typography variant="subtitle1" fontWeight={700} color="primary.main">
                {schoolHeading}
              </Typography>
              <Typography variant="body2" fontWeight={600}>
                {student.fullName} ({student.admissionNumber})
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {student.className} – {t('Section')} {student.section} • Roll #{student.rollNumber} • AY{' '}
                {exam.academicYear}
              </Typography>
            </Box>
          </Box>
          <Box sx={{ textAlign: { xs: 'left', sm: 'right' } }}>
            <StatusBadge status={exam.resultStatus} />
            <Typography variant="h6" fontWeight={700} color="#0f172a" sx={{ mt: 0.5 }}>
              {exam.percentage}% ({t('Grade')} {exam.grade})
            </Typography>
          </Box>
        </Box>

        <TableContainer component={Paper} elevation={0} sx={{ border: '1px solid #e2e8f0' }}>
          <Table size="small">
            <TableHead sx={{ bgcolor: '#f8fafc' }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>{t('Subject')}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>{t('Theory')}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>{t('Practical')}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 600 }}>{t('Total')}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{t('Grade')}</TableCell>
                <TableCell sx={{ fontWeight: 600 }}>{t('Remarks')}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {exam.subjects.map((sub) => (
                <TableRow key={sub.subjectCode}>
                  <TableCell sx={{ fontWeight: 600 }}>{sub.subjectName}</TableCell>
                  <TableCell align="right">
                    {sub.theoryObtained}/{sub.theoryMax}
                  </TableCell>
                  <TableCell align="right">
                    {sub.practicalObtained}/{sub.practicalMax}
                  </TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>
                    {sub.totalObtained}/{sub.totalMax}
                  </TableCell>
                  <TableCell>{sub.grade}</TableCell>
                  <TableCell>{sub.remarks}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>

        <Box
          sx={{
            mt: 2,
            p: 1.5,
            borderRadius: 1.5,
            bgcolor: '#f8fafc',
            border: '1px solid #e2e8f0',
          }}
        >
          <Typography variant="caption" fontWeight={700} color="#475569" display="block">
            {t('CLASS TEACHER REMARKS')}
          </Typography>
          <Typography variant="body2">{exam.classTeacherRemarks}</Typography>
        </Box>
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1.5, textAlign: 'right' }}>
          {attribution}
        </Typography>
      </DialogContent>
      <DialogActions sx={{ px: 2.5, py: 1.5 }}>
        <Button onClick={onClose} color="inherit">
          {t('Close')}
        </Button>
        <Button startIcon={<PrintIcon />} onClick={() => window.print()}>
          {t('Print')}
        </Button>
        <Button
          variant="contained"
          startIcon={<DownloadIcon />}
          onClick={handleDownload}
          sx={{ bgcolor: '#0284c7' }}
        >
          {t('Download Report Card')}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// ------------------------------------------------------------------------------
// Disabled Feature / Module Access Blocked Card
// ------------------------------------------------------------------------------
export const FeatureDisabledState: React.FC<{
  moduleName?: string;
  message?: string;
  onBack?: () => void;
}> = ({ moduleName, message, onBack }) => {
  const { t } = useLanguage();
  return (
    <Card sx={{ maxWidth: 620, mx: 'auto', mt: 4, borderRadius: 2.5, border: '1px solid #e2e8f0', boxShadow: 'none' }}>
      <CardContent sx={{ p: 4, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
        <Box
          sx={{
            width: 52,
            height: 52,
            borderRadius: '50%',
            bgcolor: '#fef3c7',
            color: '#d97706',
            display: 'grid',
            placeItems: 'center',
          }}
        >
          <LockIcon />
        </Box>
        <Typography variant="h6" fontWeight={700}>
          {moduleName ? `${t(moduleName)} · ${t('Module Disabled')}` : t('Module Disabled')}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {message ||
            t('This module is currently disabled for your school or workspace. Existing records remain safely preserved.')}
        </Typography>
        {onBack && (
          <Button variant="contained" onClick={onBack} sx={{ mt: 1 }}>
            {t('Return to Dashboard')}
          </Button>
        )}
      </CardContent>
    </Card>
  );
};
