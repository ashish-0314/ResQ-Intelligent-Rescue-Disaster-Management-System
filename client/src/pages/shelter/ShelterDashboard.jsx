import React, { useEffect, useState, useCallback } from 'react';
import { Home, Clock } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { VerificationBadge, PageLoader, ErrorBanner } from '../../components/UI';
import { formatDateTime, formatLabel } from '../../utils/constants';

export function ShelterDashboard() {
  const { addToast } = useToast();
  const [shelter, setShelter] = useState(null);
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadData = useCallback(async () => {
    setError('');
    try {
      const sRes = await api.get('/shelters/me');
      const myShelter = sRes.data.data;
      setShelter(myShelter);
      const rRes = await api.get(`/resources?shelterId=${myShelter._id}`);
      setResources(rRes.data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const saveShelter = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.patch('/shelters/me', {
        totalCapacity: Number(shelter.totalCapacity),
        currentOccupancy: Number(shelter.currentOccupancy),
        foodStatus: shelter.foodStatus,
        drinkingWaterStatus: shelter.drinkingWaterStatus,
        medicalFacilitiesAvailable: shelter.medicalFacilitiesAvailable,
        contactPhone: shelter.contactPhone,
        status: shelter.status,
      });
      addToast('Relief camp occupancy & supply status updated.', 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const distributeItem = async (resItem) => {
    const qtyStr = window.prompt(`Quantity of "${resItem.name}" (${resItem.unit}) distributed to evacuees:`, '10');
    const qty = Number(qtyStr);
    if (!qty || qty <= 0) return;
    try {
      await api.post('/resources/allocate', {
        resourceId: resItem._id,
        type: 'distribution',
        quantity: qty,
        notes: `Distributed at ${shelter.name}`,
      });
      addToast(`Recorded distribution of ${qty} ${resItem.unit}.`, 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Relief Camp & Shelter Administration"
      subtitle="Manage evacuee occupancy, food/water readiness, medical desk status, and local camp stock"
    >
      {loading ? (
        <PageLoader />
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          <ErrorBanner message={error} onRetry={loadData} />

          {shelter && (
            <form onSubmit={saveShelter} className="lg:col-span-6 resq-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Home className="w-5 h-5 text-purple-700" />
                  <div>
                    <h2 className="text-sm font-bold text-slate-900">{shelter.name}</h2>
                    <p className="font-mono text-xs text-slate-500">{shelter.campCode}</p>
                  </div>
                </div>
                <div className="text-right">
                  <VerificationBadge status={shelter.verificationStatus} />
                  <p className="mt-1 text-[11px] text-slate-500 flex items-center gap-1 justify-end">
                    <Clock className="w-3 h-3" /> {formatDateTime(shelter.lastCapacityUpdatedAt)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Total Capacity</label>
                  <input
                    type="number"
                    min={1}
                    className="resq-input"
                    value={shelter.totalCapacity}
                    onChange={(e) => setShelter({ ...shelter, totalCapacity: e.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Current Occupancy</label>
                  <input
                    type="number"
                    min={0}
                    className="resq-input"
                    value={shelter.currentOccupancy}
                    onChange={(e) => setShelter({ ...shelter, currentOccupancy: e.target.value })}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Food Supply Status</label>
                  <select
                    className="resq-input"
                    value={shelter.foodStatus}
                    onChange={(e) => setShelter({ ...shelter, foodStatus: e.target.value })}
                  >
                    <option value="sufficient">Sufficient</option>
                    <option value="limited">Limited</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Drinking Water Status</label>
                  <select
                    className="resq-input"
                    value={shelter.drinkingWaterStatus}
                    onChange={(e) => setShelter({ ...shelter, drinkingWaterStatus: e.target.value })}
                  >
                    <option value="sufficient">Sufficient</option>
                    <option value="limited">Limited</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Camp Operational Status</label>
                  <select
                    className="resq-input"
                    value={shelter.status}
                    onChange={(e) => setShelter({ ...shelter, status: e.target.value })}
                  >
                    <option value="open">Open</option>
                    <option value="full">Full</option>
                    <option value="closed">Closed</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
                  <input
                    className="resq-input"
                    value={shelter.contactPhone}
                    onChange={(e) => setShelter({ ...shelter, contactPhone: e.target.value })}
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={shelter.medicalFacilitiesAvailable}
                  onChange={(e) => setShelter({ ...shelter, medicalFacilitiesAvailable: e.target.checked })}
                />
                On-site First-Aid / Medical Desk Available
              </label>

              <button type="submit" disabled={saving} className="resq-btn-primary">
                {saving ? 'Updating...' : 'Publish Shelter Update'}
              </button>
            </form>
          )}

          {/* Camp Stock Distribution */}
          <div className="lg:col-span-6 resq-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
              Camp Relief Inventory ({resources.length})
            </div>
            <div className="divide-y divide-slate-100">
              {resources.map((r) => (
                <div key={r._id} className="p-4 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{r.name}</p>
                    <p className="text-slate-500">
                      Available: <strong>{r.availableQuantity} / {r.totalQuantity} {r.unit}</strong> ·{' '}
                      <span className="uppercase font-medium">{formatLabel(r.status)}</span>
                    </p>
                  </div>
                  <button
                    disabled={r.availableQuantity <= 0}
                    onClick={() => distributeItem(r)}
                    className="resq-btn-secondary py-1.5 text-xs"
                  >
                    Distribute
                  </button>
                </div>
              ))}
              {resources.length === 0 && (
                <p className="p-6 text-center text-xs text-slate-500">
                  No camp-assigned inventory yet. Central Command can transfer stock to your camp.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
