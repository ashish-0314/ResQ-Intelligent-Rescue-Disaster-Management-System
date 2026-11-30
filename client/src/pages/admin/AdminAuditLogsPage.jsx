import React, { useEffect, useState, useCallback } from 'react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { PageLoader, ErrorBanner } from '../../components/UI';
import { formatDateTime } from '../../utils/constants';

export function AdminAuditLogsPage() {
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [actionFilter, setActionFilter] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get('/analytics/audit-logs', {
          params: { page, limit: 25, action: actionFilter || undefined },
        });
        setLogs(data.data || []);
        setPagination(data.pagination || { page: 1, pages: 1, total: 0 });
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [actionFilter]
  );

  useEffect(() => {
    loadLogs(1);
  }, [loadLogs]);

  return (
    <DashboardLayout
      title="Security & Operations Audit Logs"
      subtitle="Immutable trail of authentication, verification, dispatch, priority overrides, and inventory mutations"
    >
      <div className="space-y-4">
        <div className="resq-card p-3.5 flex items-center gap-3">
          <input
            className="resq-input max-w-sm"
            placeholder="Filter by action (e.g., TEAM_ASSIGNED, SOS_SUBMITTED)..."
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
          />
          <span className="text-xs text-slate-500 ml-auto">Total entries: {pagination.total}</span>
        </div>

        <ErrorBanner message={error} onRetry={() => loadLogs(pagination.page)} />

        {loading ? (
          <PageLoader />
        ) : (
          <div className="resq-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Timestamp</th>
                  <th className="px-4 py-2.5">Action</th>
                  <th className="px-4 py-2.5">Entity</th>
                  <th className="px-4 py-2.5">Actor</th>
                  <th className="px-4 py-2.5">Description</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((l) => (
                  <tr key={l._id} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 text-slate-500 whitespace-nowrap">{formatDateTime(l.createdAt)}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-slate-900">{l.action}</td>
                    <td className="px-4 py-2.5">{l.entityType}</td>
                    <td className="px-4 py-2.5">
                      <span className="font-medium text-slate-800">{l.actorEmail || 'system'}</span>
                      <span className="text-slate-400 block text-[11px]">{l.actorRole}</span>
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{l.description}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {pagination.pages > 1 && (
          <div className="flex justify-end gap-2 text-xs">
            <button
              disabled={pagination.page <= 1}
              onClick={() => loadLogs(pagination.page - 1)}
              className="resq-btn-secondary py-1.5"
            >
              Previous
            </button>
            <span className="px-3 py-1.5 text-slate-600">
              Page {pagination.page} of {pagination.pages}
            </span>
            <button
              disabled={pagination.page >= pagination.pages}
              onClick={() => loadLogs(pagination.page + 1)}
              className="resq-btn-secondary py-1.5"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
