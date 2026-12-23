'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiFetch, setStoredTokens } from '@/lib/api';

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  role: 'VIEWER' | 'CONTENT_EDITOR' | 'MEDIA_OPS' | 'SUBSCRIPTION_SUPPORT' | 'ADMIN';
  subscriptions?: Array<{
    id: string;
    status: string;
    currentPeriodEnd: string;
    plan: { id: string; name: string; tier: string; maxQuality: string; maxDevices: number; maxConcurrentStreams: number };
  }>;
}

interface ToastItem {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info';
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (email: string, password: string, displayName: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  toast: (title: string, type?: 'success' | 'error' | 'info') => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15000 } } }));
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const toast = useCallback((title: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Math.random().toString(36).slice(2);
    setToasts((prev) => [...prev, { id, title, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('ss_access_token') : null;
      if (!token) {
        setUser(null);
        return;
      }
      const res = await apiFetch<{ user: UserProfile }>('/auth/me');
      setUser(res.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = async (email: string, password: string) => {
    const fingerprint = typeof window !== 'undefined'
      ? localStorage.getItem('ss_device_fp') || (() => {
          const fp = 'web-' + Math.random().toString(36).slice(2, 12);
          localStorage.setItem('ss_device_fp', fp);
          return fp;
        })()
      : 'web-ssr';

    const res = await apiFetch<{ accessToken: string; refreshToken: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, deviceFingerprint: fingerprint, deviceName: 'Web Browser', deviceType: 'WEB' }),
    });
    setStoredTokens(res.accessToken, res.refreshToken);
    await refreshUser();
    toast(`Welcome back, ${res.user.displayName}`, 'success');
    return res.user;
  };

  const register = async (email: string, password: string, displayName: string) => {
    const res = await apiFetch<{ accessToken: string; refreshToken: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    });
    setStoredTokens(res.accessToken, res.refreshToken);
    await refreshUser();
    toast('Account created! Free plan activated.', 'success');
    return res.user;
  };

  const logout = async () => {
    try {
      const refreshToken = typeof window !== 'undefined' ? localStorage.getItem('ss_refresh_token') : null;
      await apiFetch('/auth/logout', { method: 'POST', body: JSON.stringify({ refreshToken }) });
    } catch {
      // ignore
    } finally {
      setStoredTokens(null, null);
      setUser(null);
      queryClient.clear();
      toast('Signed out', 'info');
    }
  };

  return (
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={{ user, loading, refreshUser, login, register, logout, toast }}>
        {children}
        <div aria-live="polite" className="fixed bottom-5 right-5 z-50 flex flex-col gap-2">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`rounded-lg border px-4 py-3 text-sm font-medium shadow-xl backdrop-blur-md transition-all ${
                t.type === 'error'
                  ? 'border-rose-500/40 bg-rose-950/90 text-rose-100'
                  : t.type === 'success'
                    ? 'border-cyan-500/40 bg-slate-900/95 text-cyan-100'
                    : 'border-purple-500/40 bg-slate-900/95 text-slate-100'
              }`}
            >
              {t.title}
            </div>
          ))}
        </div>
      </AuthContext.Provider>
    </QueryClientProvider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside Providers');
  return ctx;
}
