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
  Typography,
} from '@mui/material';
import {
  EmojiEventsOutlined as AchievementIcon,
  DescriptionOutlined as RecordIcon,
  DirectionsBusOutlined as TransportIcon,
  SchoolOutlined as AcademicIcon,
  PersonOutline as PersonalIcon,
  AccountBalanceWalletOutlined as FeeIcon,
  AssignmentOutlined as HomeworkIcon,
} from '@mui/icons-material';
import {
  ExamResultRecord,
  HomeworkAssignment,
  PermittedStudentProfile,
  StudentFeeSummary,
  TransportDetails,
} from '@xyratech/shared-types/portal';
import { TeacherPermittedStudentProfile } from '@xyratech/shared-types/staff';
import {
  formatCurrencyINR,
  formatDisplayDate,
  formatShortDate,
} from '@xyratech/shared-utils/portalDataset';
import { ReportCardDialog, SchoolPrintBranding, StatusBadge } from './PortalPrimitives';
import { useLanguage } from './i18n';

const RowItem: React.FC<{ label: string; value?: React.ReactNode }> = ({ label, value }) => {
  const { t } = useLanguage();
  return (
    <Box
      sx={{
        display: 'flex',
        justifyContent: 'space-between',
        gap: 2,
        py: 0.75,
        borderBottom: '1px solid #f1f5f9',
        '&:last-of-type': { borderBottom: 'none' },
      }}
    >
      <Typography variant="caption" color="#64748b">
        {t(label)}
      </Typography>
      <Typography variant="body2" fontWeight={600} sx={{ textAlign: 'right' }}>
        {value || '—'}
      </Typography>
    </Box>
  );
};

export interface CentralStudentProfileProps {
  viewerRole: 'PARENT' | 'STUDENT' | 'TEACHER';
  student: PermittedStudentProfile | TeacherPermittedStudentProfile['profile'];
  attendanceSummary: {
    workingDays: number;
    presentDays: number;
    absentDays: number;
    leaveDays: number;
    percentage: number;
  };
  examinations: ExamResultRecord[];
  homework?: HomeworkAssignment[];
  fees?: StudentFeeSummary;
  transport?: TransportDetails;
  canViewParentContact?: boolean;
  title?: string;
  subtitle?: string;
  privacyNotice?: string;
  branding?: SchoolPrintBranding | null;
  headerActions?: React.ReactNode;
  onViewFullExams?: () => void;
  onManageFees?: () => void;
  onViewTransport?: () => void;
  onDownloadedReportCard?: (examName: string) => void;
}

export const CentralStudentProfile: React.FC<CentralStudentProfileProps> = ({
  viewerRole,
  student,
  attendanceSummary,
  examinations,
  homework = [],
  fees,
  transport,
  canViewParentContact = viewerRole !== 'TEACHER',
  title,
  subtitle,
  privacyNotice,
  branding,
  headerActions,
  onViewFullExams,
  onManageFees,
  onViewTransport,
  onDownloadedReportCard,
}) => {
  const { t } = useLanguage();
  const [reportExam, setReportExam] = useState<ExamResultRecord | null>(null);
  const isParent = viewerRole === 'PARENT';
  const isTeacher = viewerRole === 'TEACHER';

  const resolvedTitle =
    title ||
    (isParent
      ? `Student Profile — ${student.fullName}`
      : isTeacher
        ? `Student Profile — ${student.fullName}`
        : 'My Student Profile');

  const resolvedSubtitle =
    subtitle ||
    (isTeacher
      ? 'Read-only student record projected from central School ERP under teacher access policy'
      : 'Permitted student record details from central School ERP');

  const resolvedPrivacy =
    privacyNotice ||
    (isTeacher
      ? 'Fees, confidential medical notes, internal disciplinary records, and unauthorized guardian phone numbers are restricted from teacher profile views.'
      : 'Restricted administrative notes, sensitive clinical records, and internal disciplinary records are omitted from Portal views under school privacy policy.');

  const fatherPhone = 'fatherPhone' in student.parents ? student.parents.fatherPhone : undefined;
  const motherPhone = 'motherPhone' in student.parents ? student.parents.motherPhone : undefined;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
        <Box>
          <Typography variant="h5">{resolvedTitle}</Typography>
          <Typography variant="body2" color="text.secondary">
            {resolvedSubtitle}
          </Typography>
        </Box>
        {headerActions}
      </Box>

      {/* Profile Summary Header */}
      <Card>
        <CardContent sx={{ p: 3 }}>
          <Box
            sx={{
              display: 'flex',
              flexWrap: 'wrap',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 2,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <Avatar
                sx={{
                  width: 68,
                  height: 68,
                  bgcolor: '#e0f2fe',
                  color: '#0284c7',
                  fontWeight: 700,
                  fontSize: '1.35rem',
                }}
              >
                {student.firstName[0]}
                {student.lastName[0]}
              </Avatar>
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography variant="h6" fontWeight={700}>
                    {student.fullName}
                  </Typography>
                  <StatusBadge status={student.status} />
                </Box>
                <Typography variant="body2" color="text.secondary" fontWeight={600}>
                  {student.className} – Section {student.section} • Roll #{student.rollNumber} •{' '}
                  {student.admissionNumber}
                </Typography>
                <Typography variant="caption" color="#64748b">
                  Class Teacher: {student.classTeacher} • Academic Year {student.academicYear}
                </Typography>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {student.house && (
                <Chip size="small" label={student.house} sx={{ bgcolor: '#f1f5f9', fontWeight: 600 }} />
              )}
              <Chip
                size="small"
                label={`Attendance: ${attendanceSummary.percentage}%`}
                sx={{ bgcolor: '#ecfdf5', color: '#065f46', fontWeight: 700 }}
              />
            </Box>
          </Box>
        </CardContent>
      </Card>

      <Alert severity="info" sx={{ border: '1px solid #bae6fd' }}>
        {resolvedPrivacy}
      </Alert>

      {/* Personal & Academic Information */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <PersonalIcon sx={{ color: '#0284c7', fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                {isTeacher ? 'Basic Student & Guardian Summary' : 'Personal & Guardian Information'}
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <RowItem label="Full Name" value={student.fullName} />
              <RowItem label="Gender" value={student.gender} />
              <RowItem label="Date of Birth" value={formatDisplayDate(student.dateOfBirth)} />
              {!isTeacher && <RowItem label="Blood Group" value={student.bloodGroup} />}
              <RowItem label="Nationality" value={student.nationality} />
              <RowItem label="Primary Language" value={student.primaryLanguage} />
              <RowItem
                label="Father / Guardian"
                value={
                  canViewParentContact && fatherPhone
                    ? `${student.parents.fatherName} (${fatherPhone})`
                    : `${student.parents.fatherName} (Contact restricted)`
                }
              />
              <RowItem
                label="Mother"
                value={
                  canViewParentContact && motherPhone
                    ? `${student.parents.motherName} (${motherPhone})`
                    : `${student.parents.motherName} (Contact restricted)`
                }
              />
              {!isTeacher && (
                <RowItem
                  label="Address"
                  value={`${student.address.line1}, ${student.address.city}, ${student.address.state} ${student.address.postalCode}`}
                />
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AcademicIcon sx={{ color: '#0284c7', fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Academic & Attendance Summary
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              <RowItem label="Admission Number" value={student.admissionNumber} />
              <RowItem label="Admission Date" value={formatDisplayDate(student.admissionDate)} />
              <RowItem label="Class & Section" value={`${student.className} – ${student.section}`} />
              <RowItem label="Stream" value={student.stream || 'Standard'} />
              <RowItem label="Class Teacher" value={student.classTeacher} />
              <RowItem label="Previous School" value={student.previousSchool || 'First Enrollment'} />
              <RowItem
                label={`Attendance (${student.academicYear})`}
                value={`${attendanceSummary.percentage}% (${attendanceSummary.presentDays} present, ${attendanceSummary.absentDays} absent, ${attendanceSummary.leaveDays} leave)`}
              />
              <RowItem label="Enrolled Subjects" value={`${student.subjects.length} subjects`} />
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      {/* Examination History & Report Cards */}
      <Card>
        <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Examination History & Results
          </Typography>
          {onViewFullExams && (
            <Button size="small" onClick={onViewFullExams}>
              Full Examinations View
            </Button>
          )}
        </Box>
        <Divider />
        <CardContent sx={{ p: 2.5 }}>
          <Grid container spacing={2}>
            {examinations.map((ex) => (
              <Grid item xs={12} md={4} key={ex.id}>
                <Box sx={{ p: 2, borderRadius: 2, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                    <Typography variant="caption" color="#64748b">
                      {ex.academicYear} • {formatShortDate(ex.examDate)}
                    </Typography>
                    <StatusBadge status={ex.resultStatus} />
                  </Box>
                  <Typography variant="subtitle2" fontWeight={700}>
                    {ex.examName}
                  </Typography>
                  <Typography variant="h6" fontWeight={700} color="#0284c7" sx={{ my: 0.5 }}>
                    {ex.percentage}% (Grade {ex.grade})
                  </Typography>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={() => setReportExam(ex)}
                    sx={{ mt: 0.5 }}
                  >
                    Preview Report Card
                  </Button>
                </Box>
              </Grid>
            ))}
          </Grid>
        </CardContent>
      </Card>

      {/* Teacher Homework Snapshot OR Parent Fees / Transport */}
      {isTeacher && (
        <Card>
          <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
            <HomeworkIcon sx={{ color: '#0284c7', fontSize: 20 }} />
            <Typography variant="subtitle1" fontWeight={700}>
              Recent Homework & Academic Completion ({homework.length})
            </Typography>
          </Box>
          <Divider />
          <CardContent sx={{ p: 2.5 }}>
            {homework.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No homework records available for this student.
              </Typography>
            ) : (
              <Grid container spacing={1.5}>
                {homework.map((hw) => (
                  <Grid item xs={12} md={6} key={hw.id}>
                    <Box sx={{ p: 1.5, borderRadius: 1.5, border: '1px solid #e2e8f0', bgcolor: '#f8fafc' }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body2" fontWeight={700}>
                          {hw.title}
                        </Typography>
                        <StatusBadge status={hw.status} />
                      </Box>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {hw.subjectName} • Due {formatShortDate(hw.dueDate)}
                      </Typography>
                      {hw.gradeFeedback && (
                        <Typography variant="caption" color="#065f46" display="block" sx={{ mt: 0.5 }}>
                          {hw.gradeFeedback}
                        </Typography>
                      )}
                    </Box>
                  </Grid>
                ))}
              </Grid>
            )}
          </CardContent>
        </Card>
      )}

      {!isTeacher && transport && (
        <Grid container spacing={2.5}>
          {isParent && fees && (
            <Grid item xs={12} md={6}>
              <Card sx={{ height: '100%' }}>
                <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FeeIcon sx={{ color: '#0284c7', fontSize: 20 }} />
                    <Typography variant="subtitle1" fontWeight={700}>
                      Fee Information
                    </Typography>
                  </Box>
                  {onManageFees && (
                    <Button size="small" onClick={onManageFees}>
                      Manage Fees
                    </Button>
                  )}
                </Box>
                <Divider />
                <CardContent sx={{ p: 2.5 }}>
                  <RowItem label="Total Annual Fees" value={formatCurrencyINR(fees.totalFees)} />
                  <RowItem label="Total Paid" value={formatCurrencyINR(fees.paidFees)} />
                  <RowItem label="Pending Balance" value={formatCurrencyINR(fees.pendingBalance)} />
                  <RowItem label="Next Due Date" value={formatShortDate(fees.nextDueDate)} />
                </CardContent>
              </Card>
            </Grid>
          )}

          <Grid item xs={12} md={isParent && fees ? 6 : 12}>
            <Card sx={{ height: '100%' }}>
              <Box sx={{ px: 2.5, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <TransportIcon sx={{ color: '#0284c7', fontSize: 20 }} />
                  <Typography variant="subtitle1" fontWeight={700}>
                    Transport Information
                  </Typography>
                </Box>
                {onViewTransport && (
                  <Button size="small" onClick={onViewTransport}>
                    Details
                  </Button>
                )}
              </Box>
              <Divider />
              <CardContent sx={{ p: 2.5 }}>
                {transport.enrolled ? (
                  <>
                    <RowItem label="Route" value={`${transport.routeName} (${transport.routeNumber})`} />
                    <RowItem label="Pickup Stop" value={`${transport.pickupPoint} • ${transport.pickupTime}`} />
                    <RowItem label="Vehicle" value={transport.vehicleNumber} />
                    <RowItem label="Driver" value={`${transport.driverName} (${transport.driverPhone})`} />
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Student uses private commute (school bus transport not availed).
                  </Typography>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      )}

      {/* Achievements & School Records */}
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <AchievementIcon sx={{ color: '#10b981', fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Achievements ({student.achievements.length})
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              {student.achievements.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No achievements logged yet.
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  {student.achievements.map((a) => (
                    <Box key={a.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #f1f5f9' }}>
                      <Typography variant="body2" fontWeight={700}>
                        {a.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {a.category} • {formatShortDate(a.date)} • {a.awardedBy}
                      </Typography>
                      <Typography variant="caption" color="#475569">
                        {a.description}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>

        <Grid item xs={12} md={6}>
          <Card sx={{ height: '100%' }}>
            <Box sx={{ px: 2.5, py: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
              <RecordIcon sx={{ color: '#0284c7', fontSize: 20 }} />
              <Typography variant="subtitle1" fontWeight={700}>
                Relevant School Records ({student.schoolRecords.length})
              </Typography>
            </Box>
            <Divider />
            <CardContent sx={{ p: 2.5 }}>
              {student.schoolRecords.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No school records logged yet.
                </Typography>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                  {student.schoolRecords.map((r) => (
                    <Box key={r.id} sx={{ p: 1.5, borderRadius: 1.5, bgcolor: '#f8fafc', border: '1px solid #f1f5f9' }}>
                      <Typography variant="body2" fontWeight={700}>
                        {r.title}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" display="block">
                        AY {r.academicYear} • {formatShortDate(r.date)}
                      </Typography>
                      <Typography variant="caption" color="#475569">
                        {r.summary}
                      </Typography>
                    </Box>
                  ))}
                </Box>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <ReportCardDialog
        open={Boolean(reportExam)}
        exam={reportExam}
        student={student as PermittedStudentProfile}
        branding={branding}
        onClose={() => setReportExam(null)}
        onDownloaded={onDownloadedReportCard}
      />
    </Box>
  );
};
