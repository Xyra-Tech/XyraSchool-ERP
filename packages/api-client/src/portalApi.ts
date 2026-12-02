// ==============================================================================
// XyraTech School ERP — Portal API Client with Offline Dev Fallback
// ==============================================================================
// Automatically connects to the Express backend at /api/v1/portal when running,
// and gracefully falls back to an in-memory development service enforcing the
// exact same RBAC and parent-child isolation rules when running Vite standalone.
// ==============================================================================

import axios from 'axios';
import {
  buildChildSummary,
  createInitialAnnouncements,
  createInitialEvents,
  createInitialNotifications,
  createInitialPortalAccounts,
  createInitialStudentRecords,
  InternalPortalAccount,
  InternalStudentRecord,
  projectDashboardBundle,
} from '@xyratech/shared-utils/portalDataset';
import {
  AuthSession,
  CommunicationMessage,
  HomeworkAssignment,
  LinkedChildSummary,
  PortalDashboardBundle,
  PortalNotificationItem,
  PortalUser,
  SchoolAnnouncementItem,
} from '@xyratech/shared-types/portal';

const SESSION_KEY = 'xyratech_portal_session';

const http = axios.create({
  baseURL: '/api/v1/portal',
  timeout: 2500,
});

// In-memory offline fallback state — dead-code stripped in Vite production builds
function buildOfflinePortalStore() {
  return {
    accounts: createInitialPortalAccounts(),
    students: createInitialStudentRecords(),
    events: createInitialEvents(),
    announcements: createInitialAnnouncements(),
    notifications: createInitialNotifications(),
    resetChallenges: new Map<string, { userId: string; otp: string; verified: boolean }>(),
  };
}

const offlineStore = (import.meta.env.DEV ? buildOfflinePortalStore() : null) as ReturnType<
  typeof buildOfflinePortalStore
>;

function getStoredSession(): AuthSession | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY) || sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AuthSession;
    if (new Date(parsed.expiresAt) < new Date()) {
      localStorage.removeItem(SESSION_KEY);
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveStoredSession(session: AuthSession): void {
  const payload = JSON.stringify(session);
  if (session.rememberMe) {
    localStorage.setItem(SESSION_KEY, payload);
    sessionStorage.removeItem(SESSION_KEY);
  } else {
    sessionStorage.setItem(SESSION_KEY, payload);
    localStorage.removeItem(SESSION_KEY);
  }
}

export function clearStoredSession(): void {
  localStorage.removeItem(SESSION_KEY);
  sessionStorage.removeItem(SESSION_KEY);
}

export function restoreStoredSession(): AuthSession | null {
  return getStoredSession();
}

http.interceptors.request.use((config) => {
  const session = getStoredSession();
  if (session?.token) {
    config.headers.Authorization = `Bearer ${session.token}`;
  }
  return config;
});

// A 401 outside the auth endpoints means the stored token is no longer valid
// (server restarted, session revoked, or expired server-side). Drop the stale
// session and return the portal to its sign-in screen instead of showing a
// failed dashboard.
http.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      const url = String(error.config?.url || '');
      const isAuthEndpoint =
        url.includes('/auth/') || url.includes('/login') || url.includes('login') || url.includes('password');
      if (!isAuthEndpoint) {
        clearStoredSession();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('xyratech:portal-session-expired'));
        }
      }
    }
    return Promise.reject(error);
  }
);

const ALLOW_OFFLINE_DEV_FALLBACK = import.meta.env.DEV;

function isNetworkUnavailable(err: unknown): boolean {
  if (!ALLOW_OFFLINE_DEV_FALLBACK) return false;
  if (!axios.isAxiosError(err)) return false;
  if (err.response?.status === 503) return false;
  return (
    !err.response ||
    err.code === 'ECONNABORTED' ||
    err.response.status === 502 ||
    err.response.status === 504 ||
    (err.response.status === 500 && !err.response.data?.message)
  );
}

function findOfflineAccount(identifier: string): InternalPortalAccount | undefined {
  const q = identifier.trim().toLowerCase();
  return offlineStore.accounts.find(
    (a) =>
      a.user.email.toLowerCase() === q ||
      a.user.mobile.toLowerCase() === q ||
      a.user.username.toLowerCase() === q
  );
}

function requireOfflineUser(): PortalUser {
  const session = getStoredSession();
  if (!session) throw new Error('Session expired. Please sign in again.');
  return offlineStore.accounts.find((a) => a.user.id === session.user.id)?.user || session.user;
}

function assertOfflineStudentAccess(studentId: string): InternalStudentRecord {
  const user = requireOfflineUser();
  if (!user.linkedStudentIds.includes(studentId)) {
    throw new Error('Access denied. Student is not linked to your account.');
  }
  const rec = offlineStore.students[studentId];
  if (!rec) throw new Error('Student record not found.');
  return rec;
}

export const portalApi = {
  async login(
    identifier: string,
    password: string,
    rememberMe: boolean
  ): Promise<AuthSession> {
    try {
      const res = await http.post('/auth/login', { identifier, password, rememberMe });
      return res.data.data as AuthSession;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Invalid credentials');
      }

      const acc = findOfflineAccount(identifier);
      if (!acc || acc.password !== password) {
        throw new Error(
          'Invalid credentials. Please check your registered email, mobile, or username and password.'
        );
      }
      const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 12 * 60 * 60 * 1000;
      return {
        token: `offline-token-${acc.user.id}-${Date.now()}`,
        expiresAt: new Date(Date.now() + ttlMs).toISOString(),
        rememberMe,
        user: acc.user,
      };
    }
  },

  async logout(): Promise<void> {
    try {
      await http.post('/auth/logout');
    } catch {
      // Clear local session regardless
    } finally {
      clearStoredSession();
    }
  },

  async requestPasswordReset(
    identifier: string
  ): Promise<{ maskedContact: string; devVerificationCodeHint?: string }> {
    try {
      const res = await http.post('/auth/forgot-password', { identifier });
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Account not found');
      }
      const acc = findOfflineAccount(identifier);
      if (!acc) {
        throw new Error('No registered parent or student account matched that identifier.');
      }
      const otp = '482910';
      offlineStore.resetChallenges.set(identifier.trim().toLowerCase(), {
        userId: acc.user.id,
        otp,
        verified: false,
      });
      return {
        maskedContact: acc.user.email.replace(/(^.).*(@.*$)/, '$1***$2'),
        devVerificationCodeHint: otp,
      };
    }
  },

  async verifyResetOtp(identifier: string, otp: string): Promise<void> {
    try {
      await http.post('/auth/verify-otp', { identifier, otp });
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Invalid verification code');
      }
      const challenge = offlineStore.resetChallenges.get(identifier.trim().toLowerCase());
      if (!challenge || challenge.otp !== otp) {
        throw new Error('Invalid or expired verification code');
      }
      challenge.verified = true;
    }
  },

  async resetPassword(identifier: string, otp: string, newPassword: string): Promise<void> {
    try {
      await http.post('/auth/reset-password', { identifier, otp, newPassword });
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Failed to reset password');
      }
      const key = identifier.trim().toLowerCase();
      const challenge = offlineStore.resetChallenges.get(key);
      if (!challenge || !challenge.verified || challenge.otp !== otp) {
        throw new Error('Account verification required before resetting password');
      }
      const acc = offlineStore.accounts.find((a) => a.user.id === challenge.userId);
      if (!acc) throw new Error('Account not found');
      acc.password = newPassword;
      offlineStore.resetChallenges.delete(key);
    }
  },

  async getLinkedChildren(): Promise<LinkedChildSummary[]> {
    try {
      const res = await http.get('/parent/children');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Unable to load linked children');
      }
      const user = requireOfflineUser();
      if (user.role !== 'PARENT') {
        throw new Error('Access denied: Parent role required.');
      }
      return user.linkedStudentIds
        .map((id) => offlineStore.students[id])
        .filter(Boolean)
        .map((rec) => buildChildSummary(rec, 'PARENT'));
    }
  },

  async getStudentBundle(studentId: string): Promise<PortalDashboardBundle> {
    try {
      const res = await http.get(`/students/${encodeURIComponent(studentId)}/bundle`);
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Unable to load student portal data');
      }
      const user = requireOfflineUser();
      const rec = assertOfflineStudentAccess(studentId);
      return projectDashboardBundle(
        rec,
        user.role,
        offlineStore.events,
        offlineStore.announcements
      );
    }
  },

  async submitHomework(
    studentId: string,
    homeworkId: string,
    submissionNote: string,
    fileName: string
  ): Promise<HomeworkAssignment> {
    try {
      const res = await http.post(
        `/students/${encodeURIComponent(studentId)}/homework/${encodeURIComponent(homeworkId)}/submit`,
        { submissionNote, fileName }
      );
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Homework submission failed');
      }
      const rec = assertOfflineStudentAccess(studentId);
      const hw = rec.homework.find((h) => h.id === homeworkId);
      if (!hw) throw new Error('Homework assignment not found');
      hw.status = 'Submitted';
      hw.submittedAt = new Date().toISOString();
      hw.submissionNote = submissionNote;
      hw.submittedFileName = fileName;
      return { ...hw };
    }
  },

  async toggleAnnouncementRead(
    id: string,
    isRead: boolean
  ): Promise<SchoolAnnouncementItem> {
    try {
      const res = await http.patch(`/announcements/${encodeURIComponent(id)}/read`, { isRead });
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        throw new Error('Failed to update announcement status');
      }
      const ann = offlineStore.announcements.find((a) => a.id === id);
      if (!ann) throw new Error('Announcement not found');
      ann.isRead = isRead;
      return { ...ann };
    }
  },

  async sendCommunication(payload: {
    studentId: string;
    recipientName: string;
    subject: string;
    body: string;
  }): Promise<CommunicationMessage> {
    try {
      const res = await http.post('/communications', payload);
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Failed to send message');
      }
      const user = requireOfflineUser();
      if (user.role !== 'PARENT') {
        throw new Error('Only parents may send parent-teacher messages');
      }
      const rec = assertOfflineStudentAccess(payload.studentId);
      const msg: CommunicationMessage = {
        id: `comm-${Date.now()}`,
        studentId: payload.studentId,
        date: new Date().toISOString(),
        senderName: user.fullName,
        senderRole: 'Parent',
        recipientName: payload.recipientName,
        channel: 'Portal Message',
        subject: payload.subject,
        body: payload.body,
        deliveryStatus: 'Sent',
      };
      rec.communications.unshift(msg);
      return msg;
    }
  },

  async getNotifications(): Promise<PortalNotificationItem[]> {
    try {
      const res = await http.get('/notifications');
      return res.data.data;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        return [];
      }
      const user = requireOfflineUser();
      return offlineStore.notifications
        .filter((n) => {
          if (user.role === 'STUDENT' && n.category === 'Fees') return false;
          if (n.studentId && !user.linkedStudentIds.includes(n.studentId)) return false;
          return true;
        })
        .map((n) => ({ ...n }));
    }
  },

  async markNotificationRead(id: string): Promise<void> {
    try {
      await http.patch(`/notifications/${encodeURIComponent(id)}/read`);
    } catch {
      const n = offlineStore.notifications.find((x) => x.id === id);
      if (n) n.isRead = true;
    }
  },

  async markAllNotificationsRead(): Promise<void> {
    try {
      await http.post('/notifications/mark-all-read');
    } catch {
      const user = requireOfflineUser();
      for (const n of offlineStore.notifications) {
        if (user.role === 'STUDENT' && n.category === 'Fees') continue;
        if (n.studentId && !user.linkedStudentIds.includes(n.studentId)) continue;
        n.isRead = true;
      }
    }
  },

  async updateAccount(payload: {
    mobile?: string;
    address?: string;
    emailNotifications?: boolean;
    smsAlerts?: boolean;
    assignmentReminders?: boolean;
    feeReminders?: boolean;
  }): Promise<PortalUser> {
    try {
      const res = await http.patch('/account', payload);
      const updated = res.data.data as PortalUser;
      const cur = getStoredSession();
      if (cur) saveStoredSession({ ...cur, user: updated });
      return updated;
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Failed to update account');
      }
      const user = requireOfflineUser();
      if (payload.mobile) user.mobile = payload.mobile;
      if (payload.address) user.address = payload.address;
      user.preferences = {
        ...user.preferences,
        ...(payload.emailNotifications !== undefined
          ? { emailNotifications: payload.emailNotifications }
          : {}),
        ...(payload.smsAlerts !== undefined ? { smsAlerts: payload.smsAlerts } : {}),
        ...(payload.assignmentReminders !== undefined
          ? { assignmentReminders: payload.assignmentReminders }
          : {}),
        ...(payload.feeReminders !== undefined && user.role === 'PARENT'
          ? { feeReminders: payload.feeReminders }
          : {}),
      };
      const cur = getStoredSession();
      if (cur) saveStoredSession({ ...cur, user: { ...user } });
      return { ...user };
    }
  },

  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    try {
      await http.post('/account/change-password', { currentPassword, newPassword });
    } catch (err) {
      if (!isNetworkUnavailable(err)) {
        const msg = axios.isAxiosError(err) ? err.response?.data?.message : null;
        throw new Error(msg || 'Failed to update password');
      }
      const user = requireOfflineUser();
      const acc = offlineStore.accounts.find((a) => a.user.id === user.id);
      if (!acc || acc.password !== currentPassword) {
        throw new Error('Current password is incorrect');
      }
      acc.password = newPassword;
    }
  },

  async getSchoolContext(): Promise<any | null> {
    try {
      const res = await http.get('/school-context');
      return res.data.data;
    } catch {
      return null;
    }
  },

  async updateLanguage(language: 'en' | 'ta'): Promise<{ preferredLanguage: 'en' | 'ta' }> {
    try {
      const res = await http.patch('/account/language', { language });
      return res.data.data;
    } catch {
      return { preferredLanguage: language };
    }
  },

  async getPublicRegistrationMeta(token: string): Promise<any> {
    const res = await axios.get(`/api/v1/public/admissions/register/${encodeURIComponent(token)}`);
    return res.data.data;
  },

  async submitPublicRegistration(token: string, payload: Record<string, unknown>): Promise<any> {
    const res = await axios.post(`/api/v1/public/admissions/register/${encodeURIComponent(token)}`, payload);
    return res.data.data;
  },

  async trackPublicRegistration(trackingCode: string): Promise<any> {
    const res = await axios.get(`/api/v1/public/admissions/track/${encodeURIComponent(trackingCode)}`);
    return res.data.data;
  },
};
