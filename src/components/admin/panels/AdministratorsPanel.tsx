import React, { useEffect, useState } from 'react';
import { Shield, Trash2, UserPlus } from 'lucide-react';
import { adminFetch } from '../../../lib/api';
import type { ActivityLog, AdminProfile, AdminRole } from '../../../types/cms';
import { ConfirmDialog } from '../ConfirmDialog';

interface AdministratorsPanelProps {
  token: string;
  currentAdminId: number;
  onNotify: (msg: string, isError?: boolean) => void;
}

export function AdministratorsPanel({
  token,
  currentAdminId,
  onNotify,
}: AdministratorsPanelProps) {
  const [users, setUsers] = useState<AdminProfile[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<AdminRole>('content_admin');

  const [resetTarget, setResetTarget] = useState<AdminProfile | null>(null);
  const [resetPw, setResetPw] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<AdminProfile | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [u, l] = await Promise.all([
        adminFetch<AdminProfile[]>('/api/admin/users', token),
        adminFetch<ActivityLog[]>('/api/admin/activity-logs', token),
      ]);
      setUsers(u);
      setLogs(l);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Access denied or failed to load', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [token]);

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await adminFetch('/api/admin/users', token, {
        method: 'POST',
        body: JSON.stringify({ email, fullName, password, role }),
      });
      setEmail('');
      setFullName('');
      setPassword('');
      setRole('content_admin');
      await loadData();
      onNotify('Administrator account created.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to create administrator', true);
    } finally {
      setBusy(false);
    }
  };

  const handleRoleChange = async (user: AdminProfile, nextRole: AdminRole) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/users/${user.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ role: nextRole }),
      });
      await loadData();
      onNotify(`Updated role for ${user.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to update role', true);
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (user: AdminProfile) => {
    setBusy(true);
    try {
      await adminFetch(`/api/admin/users/${user.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ isActive: !user.isActive }),
      });
      await loadData();
      onNotify(`${user.isActive ? 'Disabled' : 'Enabled'} ${user.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Failed to update status', true);
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || resetPw.length < 8) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/users/${resetTarget.id}`, token, {
        method: 'PUT',
        body: JSON.stringify({ newPassword: resetPw }),
      });
      setResetTarget(null);
      setResetPw('');
      await loadData();
      onNotify(`Password updated for ${resetTarget.email}.`);
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Password reset failed', true);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await adminFetch(`/api/admin/users/${deleteTarget.id}`, token, { method: 'DELETE' });
      setDeleteTarget(null);
      await loadData();
      onNotify('Administrator account removed.');
    } catch (err: unknown) {
      onNotify(err instanceof Error ? err.message : 'Delete failed', true);
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-[#29292E]/60 py-8">Loading administrator accounts...</p>;
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-lg font-semibold text-[#29292E]">
          Administrator Management &amp; Activity Audit
        </h2>
        <p className="text-xs text-[#29292E]/60">
          Super Administrators have full access. Content Administrators manage website content without access to administrator accounts.
        </p>
      </div>

      <form
        onSubmit={handleAddUser}
        className="bg-white border border-[#29292E]/10 rounded-lg p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-[#29292E]">
          <UserPlus className="w-4 h-4 text-[#F000A8]" />
          <span>Add Administrator Account</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Full name"
            className="px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
          />
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Email address"
            className="px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
          />
          <input
            type="password"
            required
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password (8+ chars)"
            className="px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
          />
          <div className="flex gap-2">
            <select
              value={role}
              onChange={(e) => setRole(e.target.value as AdminRole)}
              className="flex-1 px-3 py-2 text-sm border border-[#29292E]/15 rounded-md bg-white"
            >
              <option value="content_admin">Content Admin</option>
              <option value="super_admin">Super Admin</option>
            </select>
            <button
              type="submit"
              disabled={busy}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#29292E] hover:bg-[#F000A8] rounded-md whitespace-nowrap"
            >
              Add User
            </button>
          </div>
        </div>
      </form>

      <div className="bg-white border border-[#29292E]/10 rounded-lg overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#29292E]/10 bg-[#F5F5F7] text-[11px] uppercase tracking-wider text-[#29292E]/65">
              <th className="py-3 px-4">Administrator</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Last Sign In</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#29292E]/8 text-sm">
            {users.map((u) => {
              const isSelf = u.id === currentAdminId;
              return (
                <tr key={u.id}>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-[#29292E]">
                      {u.fullName} {isSelf ? '(You)' : ''}
                    </p>
                    <p className="text-xs text-[#29292E]/60">{u.email}</p>
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role}
                      disabled={isSelf || busy}
                      onChange={(e) => handleRoleChange(u, e.target.value as AdminRole)}
                      className="px-2.5 py-1 text-xs border border-[#29292E]/15 rounded bg-white disabled:opacity-60"
                    >
                      <option value="super_admin">Super Administrator</option>
                      <option value="content_admin">Content Administrator</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      disabled={isSelf || busy}
                      onClick={() => handleToggleActive(u)}
                      className={`px-2.5 py-1 text-xs font-medium rounded border disabled:opacity-50 ${
                        u.isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-red-200 bg-red-50 text-red-700'
                      }`}
                    >
                      {u.isActive ? 'Active' : 'Disabled'}
                    </button>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-[#29292E]/60 tabular-nums">
                    {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never'}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => setResetTarget(u)}
                      className="text-xs font-semibold text-[#29292E]/75 hover:text-[#F000A8]"
                    >
                      Reset Password
                    </button>
                    {!isSelf && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(u)}
                        aria-label={`Remove ${u.email}`}
                        className="p-1.5 text-[#29292E]/60 hover:text-red-600 align-middle"
                      >
                        <Trash2 className="w-4 h-4 inline" />
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {resetTarget && (
        <form
          onSubmit={handleResetPassword}
          className="bg-white border border-[#F000A8]/30 rounded-lg p-5 flex flex-wrap items-end gap-3"
        >
          <div className="flex-1 min-w-[220px]">
            <label className="block text-xs font-semibold mb-1">
              Set New Password for {resetTarget.email}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={resetPw}
              onChange={(e) => setResetPw(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full px-3.5 py-2 text-sm border border-[#29292E]/15 rounded-md"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setResetTarget(null);
              setResetPw('');
            }}
            className="px-4 py-2 text-xs font-semibold bg-[#F5F5F7] rounded-md"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#F000A8] rounded-md"
          >
            Save New Password
          </button>
        </form>
      )}

      <div className="bg-white border border-[#29292E]/10 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-[#29292E]/10 flex items-center gap-2">
          <Shield className="w-4 h-4 text-[#91D8F5]" />
          <h3 className="text-sm font-semibold text-[#29292E]">Activity Audit Log</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#29292E]/8 bg-[#F5F5F7] text-[11px] uppercase tracking-wider text-[#29292E]/60">
                <th className="py-2.5 px-4">Timestamp</th>
                <th className="py-2.5 px-4">Admin</th>
                <th className="py-2.5 px-4">Action</th>
                <th className="py-2.5 px-4">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#29292E]/6 text-xs">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono text-[#29292E]/55 tabular-nums whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-[#29292E]">{l.adminEmail}</td>
                  <td className="py-2.5 px-4 text-[#29292E]/70">
                    {l.action} · {l.entityType}
                  </td>
                  <td className="py-2.5 px-4 text-[#29292E]/75">{l.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove Administrator"
        message={`Permanently remove administrator access for "${deleteTarget?.email}"?`}
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
