import React, { useEffect, useState, useCallback } from 'react';
import { CheckCircle2, ClipboardCheck } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { VerificationBadge, StatusBadge, PageLoader, ErrorBanner, EmptyState } from '../../components/UI';
import { formatDateTime } from '../../utils/constants';

export function VolunteerDashboard() {
  const { addToast } = useToast();
  const [profile, setProfile] = useState(null);
  const [skillsText, setSkillsText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProfile = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/volunteers/me');
      setProfile(data.data);
      setSkillsText((data.data.skills || []).join(', '));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const saveProfile = async (e) => {
    e.preventDefault();
    try {
      await api.patch('/volunteers/me', {
        availabilityStatus: profile.availabilityStatus,
        preferredServiceArea: profile.preferredServiceArea,
        experienceYears: Number(profile.experienceYears) || 0,
        trainingCertified: profile.trainingCertified,
        skills: skillsText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      addToast('Volunteer availability & skills updated.', 'success');
      loadProfile();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const updateTask = async (taskId, status) => {
    let completionNotes = '';
    if (status === 'completed') {
      completionNotes = window.prompt('Enter completion summary notes:', 'Task completed safely.') || '';
    }
    try {
      await api.patch(`/volunteers/tasks/${taskId}`, { status, completionNotes });
      addToast(`Task marked as ${status}.`, 'success');
      loadProfile();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Volunteer Operations Dashboard"
      subtitle="Manage deployment availability, field certifications, and assigned relief tasks"
    >
      {loading ? (
        <PageLoader />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <ErrorBanner message={error} onRetry={loadProfile} />

          {profile && (
            <form onSubmit={saveProfile} className="lg:col-span-5 resq-card p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Volunteer Profile</h2>
                  <p className="font-mono text-xs text-slate-500">{profile.volunteerCode}</p>
                </div>
                <VerificationBadge status={profile.verificationStatus} />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deployment Availability</label>
                <select
                  className="resq-input"
                  value={profile.availabilityStatus}
                  onChange={(e) => setProfile({ ...profile, availabilityStatus: e.target.value })}
                >
                  <option value="available">Available for Deployment</option>
                  <option value="on_task">On Active Task</option>
                  <option value="unavailable">Unavailable</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Skills (comma-separated)</label>
                <input className="resq-input" value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Preferred Service Area</label>
                  <input
                    className="resq-input"
                    value={profile.preferredServiceArea}
                    onChange={(e) => setProfile({ ...profile, preferredServiceArea: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={profile.experienceYears}
                    onChange={(e) => setProfile({ ...profile, experienceYears: e.target.value })}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={profile.trainingCertified}
                  onChange={(e) => setProfile({ ...profile, trainingCertified: e.target.checked })}
                />
                Disaster Response & First-Aid Training Certified
              </label>

              <button type="submit" className="resq-btn-primary">Save Volunteer Profile</button>
            </form>
          )}

          {/* Assigned Tasks */}
          <div className="lg:col-span-7 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ClipboardCheck className="w-4 h-4" /> Assigned Tasks & Activity History ({profile?.tasks?.length || 0})
            </h2>
            {!profile?.tasks?.length ? (
              <EmptyState
                title="No tasks assigned yet"
                description="Once approved and certified, coordinators can assign relief camp and community support tasks here."
              />
            ) : (
              profile.tasks.map((t) => (
                <div key={t._id} className="resq-card p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-500">{t.taskCode}</span>
                    <StatusBadge status={t.status} />
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900">{t.title}</h3>
                  {t.description && <p className="text-xs text-slate-600">{t.description}</p>}
                  {t.shelterId && (
                    <p className="text-xs text-slate-500">Relief Camp: {t.shelterId.name}</p>
                  )}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="text-slate-400">Assigned: {formatDateTime(t.assignedAt)}</span>
                    <div className="flex gap-2">
                      {t.status === 'assigned' && (
                        <>
                          <button onClick={() => updateTask(t._id, 'accepted')} className="resq-btn-primary py-1 text-xs">
                            Accept Task
                          </button>
                          <button onClick={() => updateTask(t._id, 'declined')} className="resq-btn-secondary py-1 text-xs">
                            Decline
                          </button>
                        </>
                      )}
                      {t.status === 'accepted' && (
                        <button onClick={() => updateTask(t._id, 'completed')} className="resq-btn-primary py-1 text-xs">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                  {t.completionNotes && (
                    <p className="text-xs text-emerald-800 bg-emerald-50 p-2 rounded">
                      Notes: {t.completionNotes}
                    </p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
