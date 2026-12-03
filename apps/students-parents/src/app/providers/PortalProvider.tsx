import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLanguage } from '@xyratech/shared-ui';
import {
  clearStoredSession,
  portalApi,
  restoreStoredSession,
  saveStoredSession,
} from '@xyratech/api-client/portal';
import {
  AuthSession,
  LinkedChildSummary,
  PortalDashboardBundle,
  PortalNotificationItem,
  PortalUser,
} from '@xyratech/shared-types/portal';

interface PortalContextValue {
  user: PortalUser | null;
  session: AuthSession | null;
  authLoading: boolean;
  bundleLoading: boolean;
  bundleError: string | null;
  linkedChildren: LinkedChildSummary[];
  selectedStudentId: string;
  bundle: PortalDashboardBundle | null;
  notifications: PortalNotificationItem[];
  unreadNotificationCount: number;
  signIn: (identifier: string, password: string, rememberMe: boolean) => Promise<PortalUser>;
  signOut: () => Promise<void>;
  selectChild: (studentId: string) => void;
  refreshBundle: () => Promise<void>;
  submitHomework: (homeworkId: string, note: string, fileName: string) => Promise<void>;
  toggleAnnouncementRead: (id: string, isRead: boolean) => Promise<void>;
  sendParentMessage: (recipientName: string, subject: string, body: string) => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateAccountSettings: (payload: {
    mobile?: string;
    address?: string;
    emailNotifications?: boolean;
    smsAlerts?: boolean;
    assignmentReminders?: boolean;
    feeReminders?: boolean;
  }) => Promise<void>;
  notify: (message: string, severity?: 'success' | 'info' | 'warning' | 'error') => void;
  toast: { open: boolean; message: string; severity: 'success' | 'info' | 'warning' | 'error' };
  closeToast: () => void;
  schoolContext: any | null;
  hasFeature: (featureKey: string) => boolean;
  hasAction: (featureKey: string, action: 'view' | 'create' | 'edit' | 'approve' | 'publish' | 'export') => boolean;
}

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<AuthSession | null>(() => restoreStoredSession());
  const [authLoading, setAuthLoading] = useState<boolean>(false);
  const [linkedChildren, setLinkedChildren] = useState<LinkedChildSummary[]>([]);
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [bundle, setBundle] = useState<PortalDashboardBundle | null>(null);
  const [bundleLoading, setBundleLoading] = useState<boolean>(false);
  const [bundleError, setBundleError] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<PortalNotificationItem[]>([]);
  const [schoolContext, setSchoolContext] = useState<any | null>(null);
  const [toast, setToast] = useState<{
    open: boolean;
    message: string;
    severity: 'success' | 'info' | 'warning' | 'error';
  }>({ open: false, message: '', severity: 'info' });

  const user = session?.user || null;

  const notify = useCallback(
    (message: string, severity: 'success' | 'info' | 'warning' | 'error' = 'info') => {
      setToast({ open: true, message, severity });
    },
    []
  );

  const closeToast = useCallback(() => {
    setToast((prev) => ({ ...prev, open: false }));
  }, []);

  // Server-side token rejection (e.g. backend restart) clears the stored
  // session in the API client; mirror that in React state so the route guards
  // send the user back to sign-in.
  useEffect(() => {
    const handleExpired = () => {
      setSession(null);
      setBundle(null);
      setLinkedChildren([]);
      setSelectedStudentId('');
      setNotifications([]);
      notify('Your session has expired. Please sign in again.', 'warning');
    };
    window.addEventListener('xyratech:portal-session-expired', handleExpired);
    return () => window.removeEventListener('xyratech:portal-session-expired', handleExpired);
  }, [notify]);

  // Periodic session expiry monitor
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => {
      if (new Date(session.expiresAt) < new Date()) {
        clearStoredSession();
        setSession(null);
        setBundle(null);
        setLinkedChildren([]);
        notify('Your session has expired. Please sign in again.', 'warning');
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [session, notify]);

  // Load linked children / active student ID + notifications when authenticated
  useEffect(() => {
    if (!user) {
      setLinkedChildren([]);
      setSelectedStudentId('');
      setBundle(null);
      setNotifications([]);
      return;
    }

    let cancelled = false;
    async function bootstrap() {
      try {
        const [notifs, childrenList] = await Promise.all([
          portalApi.getNotifications(),
          user!.role === 'PARENT' ? portalApi.getLinkedChildren() : Promise.resolve([]),
        ]);
        if (cancelled) return;
        setNotifications(notifs);
        if (user!.role === 'PARENT') {
          setLinkedChildren(childrenList);
          const initialId = childrenList[0]?.studentId || user!.linkedStudentIds[0] || '';
          setSelectedStudentId((prev) =>
            prev && childrenList.some((c) => c.studentId === prev) ? prev : initialId
          );
        } else {
          setLinkedChildren([]);
          setSelectedStudentId(user!.linkedStudentIds[0] || '');
        }
      } catch (err: any) {
        if (!cancelled) {
          setBundleError(err?.message || 'Failed to initialize portal');
        }
      }
    }
    bootstrap();

    return () => {
      cancelled = true;
    };
  }, [user]);

  const loadStudentBundle = useCallback(async (studentId: string) => {
    if (!studentId) return;
    setBundleLoading(true);
    setBundleError(null);
    try {
      const data = await portalApi.getStudentBundle(studentId);
      setBundle(data);
    } catch (err: any) {
      setBundleError(err?.message || 'Failed to load student data');
    } finally {
      setBundleLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && selectedStudentId) {
      loadStudentBundle(selectedStudentId);
    }
  }, [user, selectedStudentId, loadStudentBundle]);

  const signIn = useCallback(
    async (identifier: string, password: string, rememberMe: boolean): Promise<PortalUser> => {
      setAuthLoading(true);
      try {
        const nextSession = await portalApi.login(identifier, password, rememberMe);
        saveStoredSession(nextSession);
        setSession(nextSession);
        closeToast();
        return nextSession.user;
      } finally {
        setAuthLoading(false);
      }
    },
    [closeToast]
  );

  const signOut = useCallback(async () => {
    await portalApi.logout();
    setSession(null);
    setBundle(null);
    setLinkedChildren([]);
    setSelectedStudentId('');
    setNotifications([]);
  }, []);

  const selectChild = useCallback(
    (studentId: string) => {
      if (!user || user.role !== 'PARENT') return;
      if (!user.linkedStudentIds.includes(studentId)) {
        notify('Access denied: student is not linked to your account.', 'error');
        return;
      }
      setSelectedStudentId(studentId);
    },
    [user, notify]
  );

  const refreshBundle = useCallback(async () => {
    if (selectedStudentId) {
      await loadStudentBundle(selectedStudentId);
    }
  }, [selectedStudentId, loadStudentBundle]);

  const submitHomework = useCallback(
    async (homeworkId: string, note: string, fileName: string) => {
      if (!selectedStudentId) return;
      const updated = await portalApi.submitHomework(selectedStudentId, homeworkId, note, fileName);
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              homework: prev.homework.map((h) => (h.id === updated.id ? updated : h)),
            }
          : prev
      );
      notify(`Assignment "${updated.title}" submitted successfully.`, 'success');
    },
    [selectedStudentId, notify]
  );

  const toggleAnnouncementRead = useCallback(async (id: string, isRead: boolean) => {
    const updated = await portalApi.toggleAnnouncementRead(id, isRead);
    setBundle((prev) =>
      prev
        ? {
            ...prev,
            announcements: prev.announcements.map((a) => (a.id === id ? updated : a)),
          }
        : prev
    );
  }, []);

  const sendParentMessage = useCallback(
    async (recipientName: string, subject: string, body: string) => {
      if (!selectedStudentId) return;
      const msg = await portalApi.sendCommunication({
        studentId: selectedStudentId,
        recipientName,
        subject,
        body,
      });
      setBundle((prev) =>
        prev
          ? {
              ...prev,
              communications: [msg, ...(prev.communications || [])],
            }
          : prev
      );
      notify('Message sent to teacher/school desk.', 'success');
    },
    [selectedStudentId, notify]
  );

  const markNotificationRead = useCallback(async (id: string) => {
    await portalApi.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await portalApi.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    notify('All notifications marked as read.', 'info');
  }, [notify]);

  const updateAccountSettings = useCallback(
    async (payload: {
      mobile?: string;
      address?: string;
      emailNotifications?: boolean;
      smsAlerts?: boolean;
      assignmentReminders?: boolean;
      feeReminders?: boolean;
    }) => {
      const updatedUser = await portalApi.updateAccount(payload);
      setSession((prev) => (prev ? { ...prev, user: updatedUser } : prev));
      notify('Account details & preferences saved.', 'success');
    },
    [notify]
  );

  const { bindUserLanguage } = useLanguage();

  useEffect(() => {
    if (!user) {
      setSchoolContext(null);
      return;
    }
    portalApi
      .getSchoolContext()
      .then((ctx) => {
        setSchoolContext(ctx);
        if (ctx?.branding && typeof document !== 'undefined') {
          document.documentElement.style.setProperty('--school-primary', ctx.branding.primaryColor || '#0284c7');
          document.documentElement.style.setProperty('--school-secondary', ctx.branding.secondaryColor || '#0f172a');
        }
      })
      .catch(() => {
        setSchoolContext(null);
      });
  }, [user]);

  useEffect(() => {
    if (!user) {
      bindUserLanguage(null);
      return;
    }
    const defaultLang =
      schoolContext?.branding?.defaultLanguage === 'ta' || schoolContext?.branding?.defaultLanguage === 'en'
        ? schoolContext.branding.defaultLanguage
        : null;
    bindUserLanguage({
      userId: `portal:${user.id}`,
      userPreferredLanguage: user.preferredLanguage || null,
      schoolDefaultLanguage: defaultLang,
      onPersist: async (language) => {
        try {
          await portalApi.updateLanguage(language);
        } catch {
          // Best-effort DB persistence
        }
        setSession((prev) => {
          if (!prev) return prev;
          const next = { ...prev, user: { ...prev.user, preferredLanguage: language } };
          saveStoredSession(next);
          return next;
        });
      },
    });
  }, [user?.id, user?.preferredLanguage, schoolContext?.branding?.defaultLanguage, bindUserLanguage]);

  const hasFeature = useCallback(
    (featureKey: string): boolean => {
      if (!schoolContext?.featureMap) return true;
      return Boolean(schoolContext.featureMap[featureKey]);
    },
    [schoolContext]
  );

  const hasAction = useCallback(
    (featureKey: string, action: 'view' | 'create' | 'edit' | 'approve' | 'publish' | 'export'): boolean => {
      if (!hasFeature(featureKey)) return false;
      const act = schoolContext?.actionMap?.[featureKey];
      if (!act) return true;
      return Boolean(act[action]);
    },
    [schoolContext, hasFeature]
  );

  const unreadNotificationCount = notifications.filter((n) => !n.isRead).length;

  return (
    <PortalContext.Provider
      value={{
        user,
        session,
        authLoading,
        bundleLoading,
        bundleError,
        linkedChildren,
        selectedStudentId,
        bundle,
        notifications,
        unreadNotificationCount,
        signIn,
        signOut,
        selectChild,
        refreshBundle,
        submitHomework,
        toggleAnnouncementRead,
        sendParentMessage,
        markNotificationRead,
        markAllNotificationsRead,
        updateAccountSettings,
        notify,
        toast,
        closeToast,
        schoolContext,
        hasFeature,
        hasAction,
      }}
    >
      {children}
    </PortalContext.Provider>
  );
};

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used inside PortalProvider');
  return ctx;
}
