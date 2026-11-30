import React, { useEffect, useState, useCallback } from 'react';
import { Hospital as HospitalIcon, Clock } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { VerificationBadge, PageLoader, ErrorBanner } from '../../components/UI';
import { formatDateTime } from '../../utils/constants';

export function HospitalDashboard() {
  const { addToast } = useToast();
  const [hospital, setHospital] = useState(null);
  const [facilitiesText, setFacilitiesText] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadHospital = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.get('/hospitals/me');
      setHospital(data.data);
      setFacilitiesText((data.data.facilities || []).join(', '));
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHospital();
  }, [loadHospital]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/hospitals/me', {
        name: hospital.name,
        address: hospital.address,
        contactPhone: hospital.contactPhone,
        emergencyPhone: hospital.emergencyPhone,
        totalBeds: Number(hospital.totalBeds),
        availableBeds: Number(hospital.availableBeds),
        icuBedsAvailable: Number(hospital.icuBedsAvailable),
        emergencyCapacity: Number(hospital.emergencyCapacity),
        ambulancesTotal: Number(hospital.ambulancesTotal),
        ambulancesAvailable: Number(hospital.ambulancesAvailable),
        acceptingPatients: hospital.acceptingPatients,
        facilities: facilitiesText.split(',').map((s) => s.trim()).filter(Boolean),
      });
      addToast('Hospital emergency capacity updated and timestamped.', 'success');
      loadHospital();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout
      title="Hospital Emergency Capacity Desk"
      subtitle="Keep live bed availability, ICU slots, and ambulance readiness accurate for citizens and rescue teams"
    >
      {loading ? (
        <PageLoader />
      ) : (
        <div className="max-w-3xl space-y-5">
          <ErrorBanner message={error} onRetry={loadHospital} />

          {hospital && (
            <form onSubmit={handleSave} className="resq-card p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-2.5">
                  <HospitalIcon className="w-5 h-5 text-emerald-700" />
                  <div>
                    <h2 className="text-base font-bold text-slate-900">{hospital.name}</h2>
                    <p className="font-mono text-xs text-slate-500">
                      {hospital.hospitalCode} • Reg: {hospital.registrationNumber}
                    </p>
                  </div>
                </div>
                <div className="text-right">
                  <VerificationBadge status={hospital.verificationStatus} />
                  <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1 justify-end">
                    <Clock className="w-3 h-3" /> Last updated: {formatDateTime(hospital.lastCapacityUpdatedAt)}
                  </p>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total Beds</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={hospital.totalBeds}
                    onChange={(e) => setHospital({ ...hospital, totalBeds: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Available Beds</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={hospital.availableBeds}
                    onChange={(e) => setHospital({ ...hospital, availableBeds: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">ICU Beds Free</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={hospital.icuBedsAvailable}
                    onChange={(e) => setHospital({ ...hospital, icuBedsAvailable: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Triage Capacity</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={hospital.emergencyCapacity}
                    onChange={(e) => setHospital({ ...hospital, emergencyCapacity: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total Ambulances</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={hospital.ambulancesTotal}
                    onChange={(e) => setHospital({ ...hospital, ambulancesTotal: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Ambulances Available</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={hospital.ambulancesAvailable}
                    onChange={(e) => setHospital({ ...hospital, ambulancesAvailable: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Hotline</label>
                  <input
                    className="resq-input"
                    value={hospital.emergencyPhone}
                    onChange={(e) => setHospital({ ...hospital, emergencyPhone: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Facilities (comma-separated)</label>
                  <input
                    className="resq-input"
                    value={facilitiesText}
                    onChange={(e) => setFacilitiesText(e.target.value)}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={hospital.acceptingPatients}
                  onChange={(e) => setHospital({ ...hospital, acceptingPatients: e.target.checked })}
                />
                Currently accepting incoming emergency patients
              </label>

              <button type="submit" disabled={saving} className="resq-btn-primary">
                {saving ? 'Updating Capacity...' : 'Publish Live Capacity Update'}
              </button>
            </form>
          )}
        </div>
      )}
    </DashboardLayout>
  );
}
