import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  History,
  LogOut,
  Search,
  Settings,
  Trash2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { formatBytes } from '../lib/pdf/validators';
import {
  deleteConversionHistoryItem,
  fetchConversionHistory,
  supabase,
  upsertUserProfile,
} from '../lib/supabase';
import type { AppPage, ConversionHistoryRecord } from '../types/pdf';

interface AccountPageProps {
  onNavigate: (page: AppPage) => void;
}

function RequireAuthGuard({ onNavigate }: AccountPageProps) {
  return (
    <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
      <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
        Sign In Required
      </h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Please log in to view your dashboard, conversion history, and profile settings. You can still use all 16 PDF tools without signing in.
      </p>
      <div className="flex items-center justify-center gap-3 pt-2">
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium"
        >
          Login
        </button>
        <button
          type="button"
          onClick={() => onNavigate('tools')}
          className="px-5 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Use PDF Tools
        </button>
      </div>
    </div>
  );
}

export function DashboardPage({ onNavigate }: AccountPageProps) {
  const { user, profile, loading: authLoading, signOut } = useAuth();
  const [records, setRecords] = useState<ConversionHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    fetchConversionHistory(user.id, 50)
      .then((rows) => {
        if (active) setRecords(rows);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load history.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 text-sm text-slate-500">
        Loading account...
      </div>
    );
  }
  if (!user) return <RequireAuthGuard onNavigate={onNavigate} />;

  const displayName =
    profile?.full_name?.trim() || user.email?.split('@')[0] || 'User';
  const totalConversions = records.length;
  const completedCount = records.filter((r) => r.status === 'completed').length;
  const recentFive = records.slice(0, 5);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-6">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Account Dashboard
            <span aria-hidden="true"> · </span>
            {user.email}
          </p>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Welcome, {displayName}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => onNavigate('tools')}
            className="px-4 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium whitespace-nowrap"
          >
            New Conversion
          </button>
          <button
            type="button"
            onClick={() => onNavigate('profile')}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Settings className="w-4 h-4" />
            Settings
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOut();
              onNavigate('home');
            }}
            className="px-4 py-2.5 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Logout
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Total Conversions</p>
          <p className="font-mono text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {loading ? '—' : totalConversions}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">Successful Outputs</p>
          <p className="font-mono text-3xl font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
            {loading ? '—' : completedCount}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">File Storage Policy</p>
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Metadata Only (Zero PDF Uploads)
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900/60 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-800 dark:text-amber-300">
          {error}
        </div>
      )}

      {/* Recent Conversions */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            Recent Conversions
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('history')}
            className="text-xs font-medium text-red-600 dark:text-red-400 hover:underline inline-flex items-center gap-1.5"
          >
            <History className="w-3.5 h-3.5" />
            View Full History
          </button>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : recentFive.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              No conversions recorded yet. Convert a document to see its metadata logged here.
            </p>
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
            >
              Open PDF Tools
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3 font-medium">Tool</th>
                  <th className="px-5 py-3 font-medium">Original File</th>
                  <th className="px-5 py-3 font-medium">Output File</th>
                  <th className="px-5 py-3 font-medium text-right">Size</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {recentFive.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {row.tool_name}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                      {row.original_filename}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300 max-w-[200px] truncate">
                      {row.output_filename}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatBytes(row.file_size)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {row.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(row.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function HistoryPage({ onNavigate }: AccountPageProps) {
  const { user, loading: authLoading } = useAuth();
  const [records, setRecords] = useState<ConversionHistoryRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'completed' | 'failed'>('all');

  const loadHistory = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    setError(null);
    try {
      const rows = await fetchConversionHistory(user.id, 200);
      setRecords(rows);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch conversion history.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      void loadHistory();
    } else {
      setLoading(false);
    }
  }, [user, loadHistory]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return records.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.tool_name.toLowerCase().includes(q) ||
        r.original_filename.toLowerCase().includes(q) ||
        r.output_filename.toLowerCase().includes(q)
      );
    });
  }, [records, query, statusFilter]);

  if (authLoading) return null;
  if (!user) return <RequireAuthGuard onNavigate={onNavigate} />;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Conversion History
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Metadata log of your document conversions. Original PDF files are never uploaded to our servers.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap self-start"
        >
          Back to Dashboard
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 self-start">
          {(['all', 'completed', 'failed'] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setStatusFilter(status)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize ${
                statusFilter === status
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {status}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by file or tool..."
            className="w-full h-10 pl-9 pr-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-4 text-xs text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-10 rounded-lg bg-slate-100 dark:bg-slate-800 animate-pulse"
              />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              {records.length === 0
                ? 'Your conversion history is empty.'
                : 'No history records match your current filter.'}
            </p>
            <button
              type="button"
              onClick={() => onNavigate('tools')}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-medium"
            >
              Convert a File
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-950 text-xs text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                <tr>
                  <th className="px-5 py-3 font-medium">Tool</th>
                  <th className="px-5 py-3 font-medium">Original Filename</th>
                  <th className="px-5 py-3 font-medium">Output Filename</th>
                  <th className="px-5 py-3 font-medium text-right">Size</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium text-right">Created At</th>
                  <th className="px-5 py-3 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filtered.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="px-5 py-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      {row.tool_name}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                      {row.original_filename}
                    </td>
                    <td className="px-5 py-3 text-slate-600 dark:text-slate-300 max-w-[180px] truncate">
                      {row.output_filename}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatBytes(row.file_size)}
                    </td>
                    <td className="px-5 py-3 whitespace-nowrap">
                      {row.status === 'completed' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-red-600 dark:text-red-400">
                          <AlertCircle className="w-3.5 h-3.5" />
                          Failed
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right font-mono text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                    <td className="px-5 py-3 text-right">
                      <button
                        type="button"
                        aria-label={`Delete history record ${row.original_filename}`}
                        onClick={async () => {
                          await deleteConversionHistoryItem(user.id, row.id);
                          setRecords((prev) => prev.filter((item) => item.id !== row.id));
                        }}
                        className="p-1.5 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export function ProfilePage({ onNavigate }: AccountPageProps) {
  const { user, profile, refreshProfile, signOut, loading: authLoading } = useAuth();
  const { theme, setTheme } = useTheme();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [newPassword, setNewPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setFullName(profile?.full_name ?? '');
  }, [profile]);

  if (authLoading) return null;
  if (!user) return <RequireAuthGuard onNavigate={onNavigate} />;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setStatusMsg(null);
    if (!supabase) return;

    setSaving(true);
    try {
      await upsertUserProfile({
        id: user.id,
        full_name: fullName,
        email: user.email ?? '',
      });
      await supabase.auth.updateUser({
        data: { full_name: fullName.trim() },
      });
      if (newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          throw new Error('New password must be at least 6 characters.');
        }
        const { error: passErr } = await supabase.auth.updateUser({
          password: newPassword.trim(),
        });
        if (passErr) throw passErr;
        setNewPassword('');
      }
      await refreshProfile();
      setStatusMsg('Profile settings saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
            Profile Settings
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage your account information and appearance preferences.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('dashboard')}
          className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200"
        >
          Dashboard
        </button>
      </div>

      <form
        onSubmit={handleSaveProfile}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-900/60 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
            {error}
          </div>
        )}
        {statusMsg && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300">
            {statusMsg}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Full Name
          </label>
          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Email Address
          </label>
          <input
            type="email"
            disabled
            value={user.email ?? ''}
            className="w-full h-11 px-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950/60 text-sm text-slate-500"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Change Password (Leave blank to keep current password)
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 6 characters)"
            className="w-full h-11 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            Theme Preference
          </label>
          <div className="flex items-center gap-2">
            {(['light', 'dark'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setTheme(mode)}
                className={`px-4 py-2 rounded-lg border text-xs font-medium capitalize ${
                  theme === mode
                    ? 'border-red-600 bg-red-50 dark:bg-red-950/30 text-red-700 dark:text-red-300'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {mode} Mode
              </button>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <button
            type="button"
            onClick={async () => {
              await signOut();
              onNavigate('home');
            }}
            className="text-sm font-medium text-red-600 dark:text-red-400 hover:underline"
          >
            Sign Out
          </button>

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
