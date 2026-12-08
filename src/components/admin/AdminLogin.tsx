import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound, Lock, Mail } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export function AdminLogin() {
  const {
    needsSetup,
    requiresSetupKey,
    backendUnavailable,
    authMode,
    supabaseSetupRequired,
    passwordRecoveryActive,
    login,
    setupFirstAdmin,
    sendPasswordReset,
    completePasswordRecovery,
  } = useAuth();
  const [mode, setMode] = useState<'login' | 'reset'>('login');

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [setupKey, setSetupKey] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const msg = await setupFirstAdmin({ email, fullName, password, setupKey });
      if (typeof msg === 'string' && msg) {
        setNotice(msg);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Setup failed');
    } finally {
      setBusy(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await login(email, password);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Sign-in failed');
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (authMode === 'supabase') {
        if (passwordRecoveryActive) {
          await completePasswordRecovery(newPassword);
          setNotice('Password updated. You may now continue to your dashboard.');
          setNewPassword('');
          setMode('login');
        } else {
          await sendPasswordReset(email);
          setNotice(
            'If an administrator account matches that email, a password reset link has been sent.'
          );
        }
        return;
      }

      const res = await fetch('/api/admin/auth/reset-with-key', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, setupKey, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Password reset failed');
      }
      setNotice('Password updated. You may now sign in with your new password.');
      setMode('login');
      setPassword('');
      setNewPassword('');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
    } finally {
      setBusy(false);
    }
  };

  const showRecoveryNewPassword = authMode === 'supabase' && passwordRecoveryActive;

  return (
    <div className="min-h-screen bg-[#F5F5F7] flex flex-col justify-center py-12 px-4 sm:px-6">
      <div className="max-w-md w-full mx-auto">
        <div className="mb-6 flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#29292E]/70 hover:text-[#F000A8] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Public Website</span>
          </Link>
        </div>

        <div className="bg-white border border-[#29292E]/10 rounded-xl p-8">
          <div className="mb-7">
            <img
              src="/assets/aistudio/Glossy_Laidby_Richy_Studio_Logo_-_Removed__1__bbd9b176.png"
              alt="Laidby Richy Studio"
              className="h-12 w-auto object-contain mb-5"
            />
            <h1 className="font-editorial text-3xl font-semibold text-[#29292E]">
              {showRecoveryNewPassword
                ? 'Set New Password'
                : needsSetup
                ? 'Initialize Studio CMS'
                : mode === 'reset'
                ? 'Reset Administrator Password'
                : 'Administrator Sign In'}
            </h1>
            <p className="mt-1.5 text-sm text-[#29292E]/65">
              {showRecoveryNewPassword
                ? 'Enter a new password for your studio administrator account.'
                : needsSetup
                ? 'Create the initial Super Administrator account to unlock Laidby Richy Studio content management.'
                : mode === 'reset'
                ? authMode === 'supabase'
                  ? 'Enter your administrator email to receive a secure password reset link.'
                  : 'Verify your recovery key (`ADMIN_SETUP_KEY`) or contact your Super Administrator to update credentials.'
                : 'Sign in with your authorized studio administrator email and password.'}
            </p>
          </div>

          {backendUnavailable && (
            <div className="mb-5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
              The Admin CMS backend is not reachable right now. Please check your configuration or open the full-stack studio URL.
            </div>
          )}

          {authMode === 'supabase' && supabaseSetupRequired && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#91D8F5]/20 border border-[#91D8F5] text-xs text-[#29292E] leading-relaxed">
              <strong>One-time cloud database step:</strong> Run{' '}
              <code className="px-1 py-0.5 bg-white rounded">supabase/admin_setup.sql</code> in your
              Supabase SQL Editor and add your admin user in{' '}
              <strong>Authentication → Users</strong> before signing in.
            </div>
          )}

          {error && (
            <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed">
              {error}
            </div>
          )}

          {notice && (
            <div className="mb-5 p-3.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 leading-relaxed">
              {notice}
            </div>
          )}

          {showRecoveryNewPassword ? (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  New Password (minimum 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new password"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] disabled:opacity-60 rounded-md transition-colors"
              >
                <KeyRound className="w-4 h-4" />
                <span>{busy ? 'Updating...' : 'Save New Password'}</span>
              </button>
            </form>
          ) : needsSetup ? (
            <form onSubmit={handleSetup} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Studio Owner / Lead Administrator"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="laidbyrichystudio@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  Create Password (minimum 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Choose a strong password"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>

              {requiresSetupKey && (
                <div>
                  <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                    Server Setup Key
                  </label>
                  <input
                    type="password"
                    required
                    value={setupKey}
                    onChange={(e) => setSetupKey(e.target.value)}
                    placeholder="Enter ADMIN_SETUP_KEY"
                    className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] disabled:opacity-60 rounded-md transition-colors"
              >
                <Lock className="w-4 h-4" />
                <span>{busy ? 'Creating Account...' : 'Claim Super Admin Account'}</span>
              </button>
            </form>
          ) : mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="laidbyrichystudio@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] disabled:opacity-60 rounded-md transition-colors"
              >
                <Lock className="w-4 h-4" />
                <span>{busy ? 'Signing In...' : 'Sign In to Dashboard'}</span>
              </button>

              <div className="pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('reset');
                    setError('');
                    setNotice('');
                  }}
                  className="text-xs font-medium text-[#29292E]/65 hover:text-[#F000A8] transition-colors"
                >
                  Forgot password?
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                  Administrator Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="laidbyrichystudio@gmail.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                />
              </div>

              {authMode === 'express' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                      Server Recovery Key
                    </label>
                    <input
                      type="password"
                      required
                      value={setupKey}
                      onChange={(e) => setSetupKey(e.target.value)}
                      placeholder="ADMIN_SETUP_KEY from server secrets"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#29292E] mb-1.5">
                      New Password
                    </label>
                    <input
                      type="password"
                      required
                      minLength={8}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full px-3.5 py-2.5 text-sm border border-[#29292E]/15 rounded-md focus:outline-none focus:border-[#F000A8]"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#F000A8] hover:bg-[#29292E] disabled:opacity-60 rounded-md transition-colors"
              >
                {authMode === 'supabase' ? (
                  <>
                    <Mail className="w-4 h-4" />
                    <span>{busy ? 'Sending Link...' : 'Send Reset Email'}</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="w-4 h-4" />
                    <span>{busy ? 'Resetting...' : 'Reset Password'}</span>
                  </>
                )}
              </button>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError('');
                    setNotice('');
                  }}
                  className="text-xs font-medium text-[#29292E]/65 hover:text-[#29292E]"
                >
                  ← Back to Sign In
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
