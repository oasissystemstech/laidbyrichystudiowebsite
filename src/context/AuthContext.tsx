import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  checkSupabaseHasAdmin,
  resolveSupabaseAdminProfile,
  setCurrentSupabaseAdmin,
  setSupabaseBackendMode,
} from '../lib/supabaseAdmin';
import type { AdminProfile } from '../types/cms';

export type AdminAuthMode = 'express' | 'supabase';

interface AuthContextValue {
  token: string | null;
  admin: AdminProfile | null;
  loading: boolean;
  needsSetup: boolean;
  requiresSetupKey: boolean;
  backendUnavailable: boolean;
  authMode: AdminAuthMode;
  supabaseSetupRequired: boolean;
  passwordRecoveryActive: boolean;
  refreshStatus: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  setupFirstAdmin: (payload: {
    email: string;
    fullName: string;
    password: string;
    setupKey?: string;
  }) => Promise<string | void>;
  sendPasswordReset: (email: string) => Promise<void>;
  completePasswordRecovery: (newPassword: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [admin, setAdmin] = useState<AdminProfile | null>(null);
  const [loading, setLoading] = useState(() =>
    typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
  );
  const [needsSetup, setNeedsSetup] = useState(false);
  const [requiresSetupKey, setRequiresSetupKey] = useState(false);
  const [backendUnavailable, setBackendUnavailable] = useState(false);
  const [authMode, setAuthMode] = useState<AdminAuthMode>('express');
  const [supabaseSetupRequired, setSupabaseSetupRequired] = useState(false);
  const [passwordRecoveryActive, setPasswordRecoveryActive] = useState(false);

  const activateSupabaseMode = useCallback(async () => {
    if (!supabase) {
      setBackendUnavailable(true);
      return;
    }

    setAuthMode('supabase');
    setSupabaseBackendMode(true);
    setBackendUnavailable(false);
    setRequiresSetupKey(false);

    const { hasAdmin, setupApplied } = await checkSupabaseHasAdmin();
    setSupabaseSetupRequired(!setupApplied);
    setNeedsSetup(setupApplied && !hasAdmin);

    const isRecoveryHash =
      typeof window !== 'undefined' && window.location.hash.includes('type=recovery');
    if (isRecoveryHash) {
      setPasswordRecoveryActive(true);
    }

    const { data: sessionData } = await supabase.auth.getSession();
    const session = sessionData.session;
    if (session?.user && !isRecoveryHash) {
      const profile = await resolveSupabaseAdminProfile(
        session.user.id,
        session.user.email || ''
      );
      if (profile && profile.isActive) {
        setCurrentSupabaseAdmin(profile);
        setToken(session.access_token);
        setAdmin(profile);
        setNeedsSetup(false);
      }
    }
  }, []);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status', {
        headers: { Accept: 'application/json' },
      });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as { needsSetup: boolean; requiresSetupKey: boolean };
        setAuthMode('express');
        setSupabaseBackendMode(false);
        setSupabaseSetupRequired(false);
        setNeedsSetup(data.needsSetup);
        setRequiresSetupKey(data.requiresSetupKey);
        setBackendUnavailable(false);
      } else {
        await activateSupabaseMode();
      }
    } catch {
      await activateSupabaseMode();
    } finally {
      setLoading(false);
    }
  }, [activateSupabaseMode]);

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')) {
      refreshStatus();
    }
  }, [refreshStatus]);

  useEffect(() => {
    if (!supabase || authMode !== 'supabase') return;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryActive(true);
      } else if (event === 'SIGNED_OUT') {
        setCurrentSupabaseAdmin(null);
        setToken(null);
        setAdmin(null);
      } else if (event === 'TOKEN_REFRESHED' && session?.access_token) {
        setToken(session.access_token);
      }
    });
    return () => subscription.unsubscribe();
  }, [authMode]);

  const loginWithSupabase = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase client is not configured.');
    }
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error || !data.session || !data.user) {
      const rawMsg = error?.message || '';
      if (/email not confirmed/i.test(rawMsg)) {
        throw new Error(
          'Your email is not confirmed yet. Confirm this user in Supabase Dashboard -> Authentication -> Users, then sign in again.'
        );
      }
      if (/invalid login credentials/i.test(rawMsg)) {
        throw new Error(
          'Invalid email or password. Ensure this administrator exists in Supabase Authentication -> Users and that supabase/admin_setup.sql has been executed.'
        );
      }
      throw new Error(rawMsg || 'Sign-in failed');
    }

    const profile = await resolveSupabaseAdminProfile(
      data.user.id,
      data.user.email || cleanEmail
    );
    if (!profile) {
      await supabase.auth.signOut();
      throw new Error(
        'Signed into Supabase Auth, but this account is not yet authorized in public.admin_profiles. Run supabase/admin_setup.sql in your Supabase SQL Editor first.'
      );
    }
    if (!profile.isActive) {
      await supabase.auth.signOut();
      throw new Error('This administrator account is currently disabled.');
    }

    setAuthMode('supabase');
    setSupabaseBackendMode(true);
    setCurrentSupabaseAdmin(profile);
    setToken(data.session.access_token);
    setAdmin(profile);
    setNeedsSetup(false);
    setSupabaseSetupRequired(false);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      if (authMode === 'supabase') {
        await loginWithSupabase(email, password);
        return;
      }

      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (supabase) {
          await loginWithSupabase(email, password);
          return;
        }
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
    },
    [authMode, loginWithSupabase]
  );

  const setupFirstAdmin = useCallback(
    async (payload: { email: string; fullName: string; password: string; setupKey?: string }) => {
      if (authMode === 'supabase') {
        if (!supabase) {
          throw new Error('Supabase client is not configured.');
        }
        const cleanEmail = payload.email.trim().toLowerCase();
        const cleanName = payload.fullName.trim();
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: payload.password,
          options: {
            data: { full_name: cleanName },
            emailRedirectTo:
              typeof window !== 'undefined' ? `${window.location.origin}/admin` : undefined,
          },
        });
        if (error) {
          throw new Error(error.message || 'Unable to create administrator account');
        }
        if (data.session && data.user) {
          await supabase.rpc('claim_initial_studio_admin', {
            full_name_input: cleanName,
          });
          const profile = await resolveSupabaseAdminProfile(
            data.user.id,
            data.user.email || cleanEmail
          );
          if (!profile) {
            throw new Error(
              'Account created, please run supabase/admin_setup.sql in Supabase SQL Editor to authorize administrator access.'
            );
          }
          setCurrentSupabaseAdmin(profile);
          setToken(data.session.access_token);
          setAdmin(profile);
          setNeedsSetup(false);
          return;
        }
        return 'Account created in Supabase Auth. Please confirm your email address (or confirm the user in Supabase Dashboard -> Authentication -> Users) and then sign in.';
      }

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
    [authMode]
  );

  const sendPasswordReset = useCallback(async (email: string) => {
    if (!supabase) {
      throw new Error('Supabase client is not configured.');
    }
    const cleanEmail = email.trim().toLowerCase();
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/admin` : undefined,
    });
    if (error) {
      throw new Error(error.message || 'Unable to send password reset email');
    }
  }, []);

  const completePasswordRecovery = useCallback(async (newPassword: string) => {
    if (!supabase) {
      throw new Error('Supabase client is not configured.');
    }
    if (newPassword.length < 8) {
      throw new Error('New password must be at least 8 characters');
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      throw new Error(error.message || 'Unable to update password');
    }
    setPasswordRecoveryActive(false);
    await activateSupabaseMode();
  }, [activateSupabaseMode]);

  const logout = useCallback(() => {
    setToken(null);
    setAdmin(null);
    setCurrentSupabaseAdmin(null);
    if (supabase && authMode === 'supabase') {
      void supabase.auth.signOut();
    }
  }, [authMode]);

  return (
    <AuthContext.Provider
      value={{
        token,
        admin,
        loading,
        needsSetup,
        requiresSetupKey,
        backendUnavailable,
        authMode,
        supabaseSetupRequired,
        passwordRecoveryActive,
        refreshStatus,
        login,
        setupFirstAdmin,
        sendPasswordReset,
        completePasswordRecovery,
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
