import React, { useEffect, useState, useCallback } from 'react';
import { UserPlus, Trash2 } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageLoader, ErrorBanner } from '../../components/UI';
import { SPECIALIZATION_OPTIONS } from '../../utils/constants';

export function RescueTeamManagementPage() {
  const { addToast } = useToast();
  const [team, setTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [newMember, setNewMember] = useState({
    fullName: '',
    role: 'Rescue Specialist',
    phone: '',
    certification: '',
    bloodGroup: '',
  });

  const loadData = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/rescue-teams/me');
      setTeam(data.data.team);
      setMembers(data.data.members || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveTeam = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/rescue-teams/me', {
        name: team.name,
        leaderName: team.leaderName,
        leaderPhone: team.leaderPhone,
        specialization: team.specialization,
        capacity: Number(team.capacity),
        availabilityStatus: team.availabilityStatus,
        baseAddress: team.baseAddress,
        vehicleDetails: team.vehicleDetails,
      });
      addToast('Rescue unit profile updated.', 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const addMember = async (e) => {
    e.preventDefault();
    try {
      await api.post('/rescue-teams/members', newMember);
      addToast('Team member added to roster.', 'success');
      setNewMember({ fullName: '', role: 'Rescue Specialist', phone: '', certification: '', bloodGroup: '' });
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const removeMember = async (id) => {
    try {
      await api.delete(`/rescue-teams/members/${id}`);
      addToast('Team member removed.', 'info');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout title="Unit Profile, Vehicle & Personnel Roster" subtitle="Maintain rescue readiness, specialization, availability, and active crew">
      {loading ? (
        <PageLoader />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <ErrorBanner message={error} onRetry={loadData} />

          {team && (
            <form onSubmit={saveTeam} className="lg:col-span-6 resq-card p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-900">Unit Configuration ({team.teamCode})</h2>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Unit Name</label>
                  <input className="resq-input" value={team.name} onChange={(e) => setTeam({ ...team, name: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Availability Status</label>
                  <select
                    className="resq-input"
                    value={team.availabilityStatus}
                    onChange={(e) => setTeam({ ...team, availabilityStatus: e.target.value })}
                  >
                    <option value="available">Available</option>
                    <option value="busy">Busy</option>
                    <option value="on_mission">On Mission</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="offline">Offline</option>
                  </select>
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Primary Specialization</label>
                  <select
                    className="resq-input"
                    value={team.specialization}
                    onChange={(e) => setTeam({ ...team, specialization: e.target.value })}
                  >
                    {SPECIALIZATION_OPTIONS.map((s) => (
                      <option key={s.value} value={s.value}>{s.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Evacuation Capacity</label>
                  <input
                    type="number"
                    min={1}
                    className="resq-input"
                    value={team.capacity}
                    onChange={(e) => setTeam({ ...team, capacity: e.target.value })}
                  />
                </div>
              </div>
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Team Leader</label>
                  <input className="resq-input" value={team.leaderName} onChange={(e) => setTeam({ ...team, leaderName: e.target.value })} />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Leader Phone</label>
                  <input className="resq-input" value={team.leaderPhone} onChange={(e) => setTeam({ ...team, leaderPhone: e.target.value })} />
                </div>
              </div>
              <div className="p-3.5 rounded bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-semibold text-slate-800">Primary Rescue Vehicle</p>
                <input
                  className="resq-input text-xs"
                  placeholder="Vehicle Type"
                  value={team.vehicleDetails?.vehicleType || ''}
                  onChange={(e) =>
                    setTeam({ ...team, vehicleDetails: { ...team.vehicleDetails, vehicleType: e.target.value } })
                  }
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    className="resq-input text-xs"
                    placeholder="Registration No."
                    value={team.vehicleDetails?.registrationNumber || ''}
                    onChange={(e) =>
                      setTeam({
                        ...team,
                        vehicleDetails: { ...team.vehicleDetails, registrationNumber: e.target.value },
                      })
                    }
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={team.vehicleDetails?.operational !== false}
                      onChange={(e) =>
                        setTeam({
                          ...team,
                          vehicleDetails: { ...team.vehicleDetails, operational: e.target.checked },
                        })
                      }
                    />
                    Vehicle Operational
                  </label>
                </div>
              </div>
              <button type="submit" disabled={saving} className="resq-btn-primary">
                {saving ? 'Saving...' : 'Save Unit Configuration'}
              </button>
            </form>
          )}

          {/* Team Members Roster */}
          <div className="lg:col-span-6 space-y-4">
            <form onSubmit={addMember} className="resq-card p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <UserPlus className="w-4 h-4" /> Add Rescue Personnel
              </h2>
              <div className="grid sm:grid-cols-2 gap-2.5">
                <input
                  required
                  className="resq-input text-xs"
                  placeholder="Full Name"
                  value={newMember.fullName}
                  onChange={(e) => setNewMember({ ...newMember, fullName: e.target.value })}
                />
                <input
                  required
                  className="resq-input text-xs"
                  placeholder="Role (e.g., Diver, Medic)"
                  value={newMember.role}
                  onChange={(e) => setNewMember({ ...newMember, role: e.target.value })}
                />
                <input
                  className="resq-input text-xs"
                  placeholder="Certification"
                  value={newMember.certification}
                  onChange={(e) => setNewMember({ ...newMember, certification: e.target.value })}
                />
                <input
                  className="resq-input text-xs"
                  placeholder="Blood Group (e.g., O+)"
                  value={newMember.bloodGroup}
                  onChange={(e) => setNewMember({ ...newMember, bloodGroup: e.target.value })}
                />
              </div>
              <button type="submit" className="resq-btn-primary text-xs">Add to Roster</button>
            </form>

            <div className="resq-card overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm">
                Active Crew Roster ({members.length})
              </div>
              <div className="divide-y divide-slate-100">
                {members.map((m) => (
                  <div key={m._id} className="px-4 py-3 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-semibold text-slate-900">
                        {m.fullName} <span className="text-slate-500 font-normal">({m.role})</span>
                      </p>
                      <p className="text-slate-500">
                        {m.certification} {m.bloodGroup && `• Blood: ${m.bloodGroup}`}
                      </p>
                    </div>
                    <button onClick={() => removeMember(m._id)} className="text-red-700 hover:bg-red-50 p-1.5 rounded">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
