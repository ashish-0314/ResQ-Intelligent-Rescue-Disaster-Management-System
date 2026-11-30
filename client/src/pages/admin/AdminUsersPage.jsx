import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, XCircle, Power } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { VerificationBadge, PageLoader, ErrorBanner } from '../../components/UI';
import { ROLE_LABELS, formatDateTime } from '../../utils/constants';

export function AdminUsersPage() {
  const { addToast } = useToast();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ role: '', verificationStatus: '', search: '' });

  const loadUsers = useCallback(async () => {
    setError('');
    try {
      const params = {};
      if (filters.role) params.role = filters.role;
      if (filters.verificationStatus) params.verificationStatus = filters.verificationStatus;
      if (filters.search) params.search = filters.search;
      const { data } = await api.get('/users', { params });
      setUsers(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleVerify = async (u, status) => {
    let reason = '';
    if (status === 'rejected') {
      reason = window.prompt(`Enter rejection reason for ${u.fullName}:`, 'Incomplete operational credentials');
      if (!reason) return;
    }
    try {
      await api.patch(`/users/${u._id}/verification`, { status, reason });
      addToast(`Updated ${u.fullName} to ${status}.`, 'success');
      loadUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleToggleActive = async (u) => {
    try {
      await api.patch(`/users/${u._id}/active`, { isActive: !u.isActive });
      addToast(`Account ${u.isActive ? 'deactivated' : 'activated'}.`, 'info');
      loadUsers();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Users & Responder Approvals"
      subtitle="Verify rescue team, volunteer, hospital, and relief camp registrations and manage RBAC accounts"
    >
      <div className="space-y-4">
        <div className="resq-card p-3.5 flex flex-wrap gap-3">
          <input
            className="resq-input flex-1 min-w-[200px]"
            placeholder="Search by name, email, phone..."
            value={filters.search}
            onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
          />
          <select
            className="resq-input w-48"
            value={filters.role}
            onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
          >
            <option value="">All Roles</option>
            {Object.entries(ROLE_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
          <select
            className="resq-input w-44"
            value={filters.verificationStatus}
            onChange={(e) => setFilters((f) => ({ ...f, verificationStatus: e.target.value }))}
          >
            <option value="">All Verification States</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <ErrorBanner message={error} onRetry={loadUsers} />

        {loading ? (
          <PageLoader />
        ) : (
          <div className="resq-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">User</th>
                  <th className="px-4 py-2.5">Role</th>
                  <th className="px-4 py-2.5">Verification</th>
                  <th className="px-4 py-2.5">Status</th>
                  <th className="px-4 py-2.5">Registered</th>
                  <th className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{u.fullName}</p>
                      <p className="text-slate-500">{u.email} • {u.phone}</p>
                    </td>
                    <td className="px-4 py-3 font-medium">{ROLE_LABELS[u.role]}</td>
                    <td className="px-4 py-3">
                      <VerificationBadge status={u.verificationStatus} />
                    </td>
                    <td className="px-4 py-3">
                      <span className={u.isActive ? 'text-emerald-700 font-medium' : 'text-red-700 font-medium'}>
                        {u.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-500">{formatDateTime(u.createdAt)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        {u.verificationStatus !== 'approved' && (
                          <button
                            onClick={() => handleVerify(u, 'approved')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-600 text-white hover:bg-emerald-700 font-medium"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        {u.verificationStatus === 'pending' && (
                          <button
                            onClick={() => handleVerify(u, 'rejected')}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-red-600 text-white hover:bg-red-700 font-medium"
                          >
                            <XCircle className="w-3.5 h-3.5" /> Reject
                          </button>
                        )}
                        {u.role !== 'admin' && (
                          <button
                            onClick={() => handleToggleActive(u)}
                            className="p-1.5 rounded border border-slate-200 hover:bg-slate-100 text-slate-600"
                            title={u.isActive ? 'Deactivate user' : 'Activate user'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
