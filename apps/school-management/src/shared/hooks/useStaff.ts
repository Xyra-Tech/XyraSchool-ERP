import { useLocation } from 'react-router-dom';

export { useStaff } from '../../app/providers/StaffProvider';

/**
 * Resolves the active teaching route prefix so shared Teacher components
 * work transparently inside /staff/teacher/*, /staff/hod/teaching/*, and /staff/principal/teaching/*.
 */
export function useTeacherBasePath(): string {
  const { pathname } = useLocation();
  if (pathname.startsWith('/staff/hod/teaching')) return '/staff/hod/teaching';
  if (pathname.startsWith('/staff/principal')) return '/staff/principal/teaching';
  return '/staff/teacher';
}
