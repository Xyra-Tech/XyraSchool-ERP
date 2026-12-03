import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLanguage } from '@xyratech/shared-ui';
import {
  clearStaffSession,
  restoreStaffSession,
  saveStaffSession,
  staffApi,
} from '@xyratech/api-client/staff';
import {
  StaffAuthSession,
  StaffPreferences,
  StaffTopRole,
  StaffUser,
  TeacherNotificationItem,
  WorkspaceActionKey,
} from '@xyratech/shared-types/staff';

interface StaffContextValue {
  user: StaffUser | null;
  session: StaffAuthSession | null;
  authLoading: boolean;
  notifications: TeacherNotificationItem[];
  unreadCount: number;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  signIn: (
    identifier: string,
    password: string,
    rememberMe: boolean,
    selectedRole?: StaffTopRole
  ) => Promise<StaffUser>;
  signOut: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  updateProfile: (payload: { mobile?: string; qualification?: string }) => Promise<void>;
  updateSettings: (payload: Partial<StaffPreferences>) => Promise<void>;
  notify: (message: string, severity?: 'success' | 'info' | 'warning' | 'error') => void;
  toast: { open: boolean; message: string; severity: 'success' | 'info' | 'warning' | 'error' };
  closeToast: () => void;
  schoolContext: any | null;
  hasFeature: (featureKey: string) => boolean;
  hasAction: (featureKey: string, action: WorkspaceActionKey) => boolean;
  refreshSchoolContext: () => Promise<void>;
}

const StaffContext = createContext<StaffContextValue | undefined>(undefined);

export const StaffProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<StaffAuthSession | null>(() => restoreStaffSession());
  const [authLoading, setAuthLoading] = useState(false);
  const [schoolContext, setSchoolContext] = useState<any | null>(null);
  const [notifications, setNotifications] = useState<TeacherNotificationItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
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
      setNotifications([]);
      notify('Your staff session has expired. Please sign in again.', 'warning');
    };
    window.addEventListener('xyratech:staff-session-expired', handleExpired);
    return () => window.removeEventListener('xyratech:staff-session-expired', handleExpired);
  }, [notify]);

  // Session expiry monitor
  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => {
      if (new Date(session.expiresAt) < new Date()) {
        clearStaffSession();
        setSession(null);
        setNotifications([]);
        notify('Your staff session has expired. Please sign in again.', 'warning');
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [session, notify]);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const list = await staffApi.getNotifications();
      setNotifications(list);
    } catch {
      // Ignore notification background fetch error
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }
    refreshNotifications();
  }, [user, refreshNotifications]);

  const signIn = useCallback(
    async (
      identifier: string,
      password: string,
      rememberMe: boolean,
      selectedRole?: StaffTopRole
    ): Promise<StaffUser> => {
      setAuthLoading(true);
      try {
        const next = await staffApi.login(identifier, password, rememberMe, selectedRole);
        saveStaffSession(next);
        setSession(next);
        closeToast();
        return next.user;
      } finally {
        setAuthLoading(false);
      }
    },
    [closeToast]
  );

  const signOut = useCallback(async () => {
    await staffApi.logout();
    setSession(null);
    setNotifications([]);
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    await staffApi.markNotificationRead(id);
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    await staffApi.markAllNotificationsRead();
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, []);

  const updateProfile = useCallback(
    async (payload: { mobile?: string; qualification?: string }) => {
      const updatedUser = await staffApi.updateProfile(payload);
      setSession((prev) => {
        if (!prev) return prev;
        const next = { ...prev, user: updatedUser };
        saveStaffSession(next);
        return next;
      });
      notify('Staff profile updated cleanly.', 'success');
    },
    [notify]
  );

  const updateSettings = useCallback(
    async (payload: Partial<StaffPreferences>) => {
      const updatedUser = await staffApi.updateSettings(payload);
      setSession((prev) => {
        if (!prev) return prev;
        const next = { ...prev, user: updatedUser };
        saveStaffSession(next);
        return next;
      });
      notify('Preferences saved.', 'success');
    },
    [notify]
  );

  const { bindUserLanguage } = useLanguage();

  const refreshSchoolContext = useCallback(async () => {
    if (!user) {
      setSchoolContext(null);
      return;
    }
    try {
      const ctx = await staffApi.getSchoolContext();
      setSchoolContext(ctx);
      if (ctx?.branding && typeof document !== 'undefined') {
        document.documentElement.style.setProperty('--school-primary', ctx.branding.primaryColor || '#0284c7');
        document.documentElement.style.setProperty('--school-secondary', ctx.branding.secondaryColor || '#0f172a');
      }
    } catch {
      // Non-fatal
    }
  }, [user]);

  useEffect(() => {
    refreshSchoolContext();
  }, [refreshSchoolContext]);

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
      userId: `staff:${user.id}`,
      userPreferredLanguage: user.preferredLanguage || null,
      schoolDefaultLanguage: defaultLang,
      onPersist: async (language) => {
        try {
          await staffApi.updateLanguage(language);
        } catch {
          // Best-effort DB persistence
        }
        setSession((prev) => {
          if (!prev) return prev;
          const next = { ...prev, user: { ...prev.user, preferredLanguage: language } };
          saveStaffSession(next);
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
    (featureKey: string, action: WorkspaceActionKey): boolean => {
      if (!hasFeature(featureKey)) return false;
      const act = schoolContext?.actionMap?.[featureKey];
      if (!act) return true;
      return Boolean(act[action]);
    },
    [schoolContext, hasFeature]
  );

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <StaffContext.Provider
      value={{
        user,
        session,
        authLoading,
        notifications,
        unreadCount,
        searchQuery,
        setSearchQuery,
        signIn,
        signOut,
        refreshNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        updateProfile,
        updateSettings,
        notify,
        toast,
        closeToast,
        schoolContext,
        hasFeature,
        hasAction,
        refreshSchoolContext,
      }}
    >
      {children}
    </StaffContext.Provider>
  );
};

export function useStaff(): StaffContextValue {
  const ctx = useContext(StaffContext);
  if (!ctx) throw new Error('useStaff must be used inside StaffProvider');
  return ctx;
}
