import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { AdminProfile } from '../types/cms';

interface AuthContextValue {
  token: string | null;
  admin: AdminProfile | null;
  loading: boolean;
  needsSetup: boolean;
  requiresSetupKey: boolean;
  backendUnavailable: boolean;
  refreshStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  setupFirstAdmin: (payload: {
    email: string;
    fullName: string;
    password: string;
    setupKey?: string;
  }) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Token stays strictly in React memory for security
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
  );
  const [needsSetup, setNeedsSetup] = useState(false);
  const [requiresSetupKey, setRequiresSetupKey] = useState(false);
  const [backendUnavailable, setBackendUnavailable] = useState(false);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status', {
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { needsSetup: boolean; requiresSetupKey: boolean };
        setNeedsSetup(data.needsSetup);
        setRequiresSetupKey(data.requiresSetupKey);
        setBackendUnavailable(false);
      } else {
        setBackendUnavailable(true);
      }
    } catch {
      setBackendUnavailable(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      refreshStatus();
    }
  }, [refreshStatus]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        'Admin CMS authentication API is not available on this host. Please sign in from the full-stack studio URL.'
      );
    }
    const data = (await res.json().catch(() => ({}))) as {
      error?: string;
      token?: string;
      admin?: AdminProfile;
    };
    if (!res.ok || !data.token || !data.admin) {
      throw new Error(data.error || 'Sign-in failed');
    }
    setToken(data.token);
    setAdmin(data.admin);
    setNeedsSetup(false);
  }, []);

  const setupFirstAdmin = useCallback(
    async (payload: { email: string; fullName: string; password: string; setupKey?: string }) => {
      const res = await fetch('/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'Admin CMS setup API is not available on this host. Please complete setup from the full-stack studio URL.'
        );
      }
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        token?: string;
        admin?: AdminProfile;
      };
      if (!res.ok || !data.token || !data.admin) {
        throw new Error(data.error || 'Administrator setup failed');
      }
      setToken(data.token);
      setAdmin(data.admin);
      setNeedsSetup(false);
    },
    []
  );

  const logout = useCallback(() => {
    setToken(null);
    setAdmin(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        token,
        admin,
        loading,
        needsSetup,
        requiresSetupKey,
        backendUnavailable,
        refreshStatus,
        login,
        setupFirstAdmin,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
