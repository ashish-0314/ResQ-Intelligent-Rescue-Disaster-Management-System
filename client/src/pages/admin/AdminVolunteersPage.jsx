import React, { useEffect, useState, useCallback } from 'react';
import { ClipboardList, CheckCircle2 } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { VerificationBadge, PageLoader, ErrorBanner } from '../../components/UI';
import { formatLabel } from '../../utils/constants';

export function AdminVolunteersPage() {
  const { addToast } = useToast();
  const [volunteers, setVolunteers] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedVol, setSelectedVol] = useState(null);
  const [taskForm, setTaskForm] = useState({ title: '', description: '', shelterId: '' });

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [vRes, sRes] = await Promise.all([api.get('/volunteers'), api.get('/shelters')]);
      setVolunteers(vRes.data.data || []);
      setShelters(sRes.data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const assignTask = async (e) => {
    e.preventDefault();
    if (!selectedVol) return;
    try {
      await api.post(`/volunteers/${selectedVol._id}/tasks`, {
        ...taskForm,
        shelterId: taskForm.shelterId || null,
      });
      addToast(`Task assigned to ${selectedVol.userId?.fullName}.`, 'success');
      setSelectedVol(null);
      setTaskForm({ title: '', description: '', shelterId: '' });
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Volunteer Operations"
      subtitle="Only verified and training-certified volunteers are eligible for operational field tasks"
    >
      <div className="space-y-5">
        <ErrorBanner message={error} onRetry={loadData} />

        {loading ? (
          <PageLoader />
        ) : (
          <div className="resq-card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2.5">Volunteer</th>
                  <th className="px-4 py-2.5">Skills & Service Area</th>
                  <th className="px-4 py-2.5">Verification & Training</th>
                  <th className="px-4 py-2.5">Availability</th>
                  <th className="px-4 py-2.5">Completed</th>
                  <th className="px-4 py-2.5 text-right">Operational Task</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {volunteers.map((v) => {
                  const eligible = v.verificationStatus === 'approved' && v.trainingCertified;
                  return (
                    <tr key={v._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-slate-900">{v.userId?.fullName}</p>
                        <p className="text-slate-500 font-mono text-[11px]">{v.volunteerCode} · {v.userId?.phone}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-slate-800">{(v.skills || []).join(', ') || 'General'}</p>
                        <p className="text-slate-500">{v.preferredServiceArea} ({v.experienceYears} yr exp)</p>
                      </td>
                      <td className="px-4 py-3 space-y-1">
                        <VerificationBadge status={v.verificationStatus} />
                        <p className={`text-[11px] font-medium ${v.trainingCertified ? 'text-emerald-700' : 'text-amber-700'}`}>
                          {v.trainingCertified ? 'Training Certified' : 'Not Field Certified'}
                        </p>
                      </td>
                      <td className="px-4 py-3">{formatLabel(v.availabilityStatus)}</td>
                      <td className="px-4 py-3 font-mono font-semibold">{v.completedTasksCount}</td>
                      <td className="px-4 py-3 text-right">
                        {eligible ? (
                          <button
                            onClick={() => setSelectedVol(v)}
                            className="resq-btn-primary py-1.5 text-xs"
                          >
                            <ClipboardList className="w-3.5 h-3.5" /> Assign Task
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Requires approval & certification</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedVol && (
        <div className="fixed inset-0 z-[10000] bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={assignTask} className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700" />
              Assign Operational Task to {selectedVol.userId?.fullName}
            </h3>
            <input
              required
              className="resq-input"
              placeholder="Task title (e.g., Coordinate food packet distribution)"
              value={taskForm.title}
              onChange={(e) => setTaskForm((f) => ({ ...f, title: e.target.value }))}
            />
            <textarea
              rows={3}
              className="resq-input"
              placeholder="Detailed operational instructions..."
              value={taskForm.description}
              onChange={(e) => setTaskForm((f) => ({ ...f, description: e.target.value }))}
            />
            <select
              className="resq-input"
              value={taskForm.shelterId}
              onChange={(e) => setTaskForm((f) => ({ ...f, shelterId: e.target.value }))}
            >
              <option value="">Optional: Associate Relief Camp</option>
              {shelters.map((s) => (
                <option key={s._id} value={s._id}>{s.name}</option>
              ))}
            </select>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSelectedVol(null)} className="resq-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="resq-btn-primary">Assign Task</button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
