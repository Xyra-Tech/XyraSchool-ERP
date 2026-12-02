import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@xyratech/shared-ui';
import { api, getToken, setToken, SESSION_EVENT } from '../api';
import type { PlatformAdmin } from '../types';

interface AuthContextValue {
  admin: PlatformAdmin | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<PlatformAdmin>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [admin, setAdmin] = useState<PlatformAdmin | null>(null);
  const [loading, setLoading] = useState(true);
  const { bindUserLanguage } = useLanguage();

  useEffect(() => {
    if (!admin) {
      bindUserLanguage(null);
      return;
    }
    bindUserLanguage({
      userId: `platform:${admin.id}`,
      userPreferredLanguage: admin.preferredLanguage || null,
      onPersist: async (language) => {
        try {
          await api.patch('/auth/language', { language });
          setAdmin((prev) => (prev ? { ...prev, preferredLanguage: language } : prev));
        } catch {
          // Local storage preserves preference if offline
        }
      },
    });
  }, [admin?.id, admin?.preferredLanguage, bindUserLanguage]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!getToken()) {
        setLoading(false);
        return;
      }
      try {
        const result = await api.get<{ data: PlatformAdmin }>('/auth/me');
        if (!cancelled) setAdmin(result.data);
      } catch {
        if (!cancelled) {
          setToken(null);
          setAdmin(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const onExpired = () => setAdmin(null);
    window.addEventListener(SESSION_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EVENT, onExpired);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const result = await api.post<{ data: { token: string; admin: PlatformAdmin } }>(
      '/auth/login',
      { email, password },
      false
    );
    setToken(result.data.token);
    setAdmin(result.data.admin);
    return result.data.admin;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // Revocation is best-effort; the local session is cleared regardless.
    }
    setToken(null);
    setAdmin(null);
  }, []);

  const value = useMemo(
    () => ({ admin, loading, login, logout }),
    [admin, loading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
