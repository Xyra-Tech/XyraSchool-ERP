import React from 'react';
import { Button } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { usePortal } from '../../app/providers/PortalProvider';
import { computeAttendanceStats } from '@xyratech/shared-utils/portalDataset';
import { EmptyState, ErrorState, LoadingState, useLanguage } from '@xyratech/shared-ui';
import { CentralStudentProfile } from '@xyratech/shared-ui';

export const StudentProfileViewPage: React.FC = () => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { user, bundle, bundleLoading, bundleError, refreshBundle, notify, schoolContext } = usePortal();

  if (bundleLoading && !bundle) return <LoadingState lines={4} />;
  if (bundleError) return <ErrorState message={bundleError} onRetry={refreshBundle} />;
  if (!user || !bundle) {
    return (
      <EmptyState
        title={t('No Student Profile Linked')}
        description={t('No enrolled student profile is currently linked to your portal account.')}
      />
    );
  }

  const isParent = user.role === 'PARENT';
  const att = computeAttendanceStats(bundle.attendance, bundle.student.academicYear);

  return (
    <CentralStudentProfile
      viewerRole={user.role}
      student={bundle.student}
      attendanceSummary={att}
      examinations={bundle.examinations}
      fees={bundle.fees}
      transport={bundle.transport}
      branding={schoolContext?.branding}
      headerActions={
        isParent ? (
          <Button variant="outlined" size="small" onClick={() => navigate('/portal/parent/children')}>
            {t('Switch Child')}
          </Button>
        ) : undefined
      }
      onViewFullExams={() =>
        navigate(isParent ? '/portal/parent/examinations' : '/portal/student/results')
      }
      onManageFees={() => navigate('/portal/parent/fees')}
      onViewTransport={() =>
        navigate(isParent ? '/portal/parent/transport' : '/portal/student/transport')
      }
      onDownloadedReportCard={(name) => notify(`Report card downloaded for ${name}.`, 'success')}
    />
  );
};
