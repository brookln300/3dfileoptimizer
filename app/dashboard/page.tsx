'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { EXPIRY_DAYS, MAX_STORED_FILES } from '@/app/lib/storage';

interface FileRecord {
  id: string;
  file_name: string;
  file_type: string;
  original_size_bytes: number;
  optimized_size_bytes: number | null;
  status: string;
  tier: string;
  analysis_data: Record<string, unknown> | null;
  optimization_data: Record<string, unknown> | null;
  download_count: number;
  expires_at: string;
  deleted_at: string | null;
  created_at: string;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function timeUntil(dateStr: string): string {
  const diff = new Date(dateStr).getTime() - Date.now();
  if (diff <= 0) return 'Expired';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  if (days > 0) return `${days}d ${hours}h`;
  return `${hours}h`;
}

function statusBadge(status: string, expiresAt: string, deletedAt: string | null) {
  if (deletedAt) return { label: 'Deleted', color: 'bg-gray-100 text-gray-500' };
  if (new Date(expiresAt) < new Date()) return { label: 'Expired', color: 'bg-red-100 text-red-700' };
  const map: Record<string, { label: string; color: string }> = {
    uploaded: { label: 'Uploaded', color: 'bg-yellow-100 text-yellow-700' },
    analyzing: { label: 'Analyzing', color: 'bg-blue-100 text-blue-700' },
    optimized: { label: 'Ready', color: 'bg-green-100 text-green-700' },
    failed: { label: 'Failed', color: 'bg-red-100 text-red-700' },
  };
  return map[status] || { label: status, color: 'bg-gray-100 text-gray-600' };
}

export default function DashboardPage() {
  const { user, session, tier, loading: authLoading, signOut } = useAuth();
  const router = useRouter();
  const [files, setFiles] = useState<FileRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);

  const loadFiles = useCallback(async () => {
    if (!session?.access_token) return;
    const res = await fetch('/api/files', {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const data = await res.json();
      setFiles(data.files || []);
    }
    setLoading(false);
  }, [session]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push('/auth');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (session) loadFiles();
  }, [session, loadFiles]);

  const handleDownload = async (fileId: string) => {
    if (!session?.access_token) return;
    const res = await fetch(`/api/files/download?id=${fileId}`, {
      headers: { Authorization: `Bearer ${session.access_token}` },
    });
    if (res.ok) {
      const { url, fileName } = await res.json();
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
    } else {
      const { error } = await res.json();
      alert(error || 'Download failed');
    }
  };

  const handleDelete = async (fileId: string) => {
    if (!session?.access_token || !confirm('Delete this file? This cannot be undone.')) return;
    setDeleting(fileId);
    await fetch('/api/files', {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${session.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ fileId }),
    });
    await loadFiles();
    setDeleting(null);
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-gray-400">Loading...</p>
      </div>
    );
  }

  const activeFiles = files.filter(f => !f.deleted_at && new Date(f.expires_at) > new Date());
  const expiredFiles = files.filter(f => f.deleted_at || new Date(f.expires_at) <= new Date());
  const storageUsed = activeFiles.reduce((sum, f) => sum + (f.optimized_size_bytes || f.original_size_bytes), 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <a href="/" className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7c0-2-1-3-3-3H7C5 4 4 5 4 7z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6M12 9v6" />
              </svg>
            </div>
            <h1 className="text-lg font-bold text-gray-900">3D File Optimizer</h1>
          </a>
          <div className="flex items-center gap-4">
            <a href="/" className="text-sm text-gray-600 hover:text-gray-900">Optimizer</a>
            <span className="text-xs px-2 py-1 rounded-full bg-brand-100 text-brand-700 font-medium capitalize">{tier}</span>
            <button onClick={signOut} className="text-sm text-gray-500 hover:text-gray-900">
              Sign Out
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Stats row */}
        <div className="grid sm:grid-cols-4 gap-4 mb-8">
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Active Files</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{activeFiles.length}</p>
            <p className="text-xs text-gray-400 mt-1">of {MAX_STORED_FILES[tier]} max</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Storage Used</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{formatBytes(storageUsed)}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Total Processed</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{files.length}</p>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs text-gray-500 uppercase tracking-wide">Download Window</p>
            <p className="text-2xl font-bold text-gray-900 mt-1">{EXPIRY_DAYS[tier]} days</p>
          </div>
        </div>

        {/* Active files */}
        <div className="mb-8">
          <h2 className="text-lg font-bold text-gray-900 mb-4">Active Files</h2>
          {loading ? (
            <p className="text-gray-400 text-sm">Loading files...</p>
          ) : activeFiles.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <p className="text-gray-500">No files yet. Go to the <a href="/" className="text-brand-600 font-medium hover:underline">optimizer</a> to process your first file.</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-500">File</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden sm:table-cell">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">Size</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden sm:table-cell">Expires</th>
                    <th className="text-right px-4 py-3 font-medium text-gray-500">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {activeFiles.map((file) => {
                    const badge = statusBadge(file.status, file.expires_at, file.deleted_at);
                    const savings = file.optimized_size_bytes
                      ? ((1 - file.optimized_size_bytes / file.original_size_bytes) * 100).toFixed(1)
                      : null;
                    return (
                      <tr key={file.id} className="border-b border-gray-50 hover:bg-gray-50">
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900 truncate max-w-[200px]">{file.file_name}</p>
                          <p className="text-xs text-gray-400">{new Date(file.created_at).toLocaleDateString()}</p>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className="uppercase text-xs font-medium text-gray-600">{file.file_type}</span>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          <p className="text-gray-700">{formatBytes(file.optimized_size_bytes || file.original_size_bytes)}</p>
                          {savings && <p className="text-xs text-green-600">-{savings}%</p>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${badge.color}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className="text-gray-600">{timeUntil(file.expires_at)}</span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            {file.status === 'optimized' && (
                              <button
                                onClick={() => handleDownload(file.id)}
                                className="px-3 py-1 text-xs bg-brand-600 text-white rounded-md hover:bg-brand-700 transition-colors"
                              >
                                Download
                              </button>
                            )}
                            <button
                              onClick={() => handleDelete(file.id)}
                              disabled={deleting === file.id}
                              className="px-3 py-1 text-xs border border-gray-300 text-gray-600 rounded-md hover:bg-red-50 hover:text-red-600 hover:border-red-300 transition-colors disabled:opacity-50"
                            >
                              {deleting === file.id ? '...' : 'Delete'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Past / Expired files */}
        {expiredFiles.length > 0 && (
          <div>
            <h2 className="text-lg font-bold text-gray-900 mb-4">Past Prints</h2>
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-4 py-3 font-medium text-gray-500">File</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden sm:table-cell">Type</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">Original Size</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden md:table-cell">Savings</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500">Status</th>
                    <th className="text-left px-4 py-3 font-medium text-gray-500 hidden sm:table-cell">Downloads</th>
                  </tr>
                </thead>
                <tbody>
                  {expiredFiles.map((file) => {
                    const badge = statusBadge(file.status, file.expires_at, file.deleted_at);
                    const savings = file.optimized_size_bytes
                      ? ((1 - file.optimized_size_bytes / file.original_size_bytes) * 100).toFixed(1)
                      : null;
                    return (
                      <tr key={file.id} className="border-b border-gray-50">
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-500 truncate max-w-[200px]">{file.file_name}</p>
                          <p className="text-xs text-gray-400">{new Date(file.created_at).toLocaleDateString()}</p>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell">
                          <span className="uppercase text-xs font-medium text-gray-400">{file.file_type}</span>
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell text-gray-500">
                          {formatBytes(file.original_size_bytes)}
                        </td>
                        <td className="px-4 py-3 hidden md:table-cell">
                          {savings ? <span className="text-green-600 text-xs">-{savings}%</span> : <span className="text-gray-400">—</span>}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${badge.color}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3 hidden sm:table-cell text-gray-500">
                          {file.download_count}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-gray-400 mt-2">
              File data has been removed. Analysis metadata is kept for your records.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
