import React, { useEffect, useState, useCallback } from 'react';
import { Trash2, PlusCircle } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ResQMap } from '../../components/ResQMap';
import { VerificationBadge, PriorityBadge, PageLoader, ErrorBanner } from '../../components/UI';
import { DEFAULT_CENTER, formatDateTime, formatLabel } from '../../utils/constants';

export function AdminFacilitiesZonesPage() {
  const { addToast } = useToast();
  const [hospitals, setHospitals] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [zoneCoords, setZoneCoords] = useState({ lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] });
  const [zoneForm, setZoneForm] = useState({
    name: '',
    disasterType: 'flood',
    riskLevel: 'critical',
    radiusMeters: 1500,
    advisoryMessage: 'Evacuate low-lying streets and proceed to elevated relief camps.',
  });

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [hRes, sRes, zRes] = await Promise.all([
        api.get('/hospitals'),
        api.get('/shelters'),
        api.get('/high-risk-zones?activeOnly=false'),
      ]);
      setHospitals(hRes.data.data || []);
      setShelters(sRes.data.data || []);
      setZones(zRes.data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const createZone = async (e) => {
    e.preventDefault();
    try {
      await api.post('/high-risk-zones', {
        ...zoneForm,
        lat: zoneCoords.lat,
        lng: zoneCoords.lng,
      });
      addToast('High-risk zone created and alert broadcast.', 'success');
      setZoneForm((f) => ({ ...f, name: '' }));
      loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const deleteZone = async (id) => {
    try {
      await api.delete(`/high-risk-zones/${id}`);
      addToast('High-risk zone removed.', 'info');
      loadAll();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Hospitals, Relief Camps & High-Risk Zones"
      subtitle="Monitor verified medical and shelter capacities and publish geographical hazard zones"
    >
      {loading ? (
        <PageLoader />
      ) : (
        <div className="space-y-6">
          <ErrorBanner message={error} onRetry={loadAll} />

          {/* High Risk Zone Creator + Map */}
          <div className="grid lg:grid-cols-12 gap-5">
            <form onSubmit={createZone} className="lg:col-span-5 resq-card p-5 space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <PlusCircle className="w-4 h-4 text-resq-red" /> Publish High-Risk Hazard Zone
              </h2>
              <p className="text-xs text-slate-500">
                Click the map on the right to place the zone center, then set radius and advisory.
              </p>
              <input
                required
                className="resq-input"
                placeholder="Zone Name (e.g., Periyar North Embankment)"
                value={zoneForm.name}
                onChange={(e) => setZoneForm((f) => ({ ...f, name: e.target.value }))}
              />
              <div className="grid grid-cols-3 gap-2">
                <select
                  className="resq-input text-xs"
                  value={zoneForm.disasterType}
                  onChange={(e) => setZoneForm((f) => ({ ...f, disasterType: e.target.value }))}
                >
                  <option value="flood">Flood</option>
                  <option value="cyclone">Cyclone</option>
                  <option value="fire">Fire</option>
                  <option value="earthquake">Earthquake</option>
                  <option value="landslide">Landslide</option>
                </select>
                <select
                  className="resq-input text-xs"
                  value={zoneForm.riskLevel}
                  onChange={(e) => setZoneForm((f) => ({ ...f, riskLevel: e.target.value }))}
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="moderate">Moderate</option>
                </select>
                <input
                  type="number"
                  min={100}
                  max={25000}
                  className="resq-input text-xs"
                  placeholder="Radius (m)"
                  value={zoneForm.radiusMeters}
                  onChange={(e) => setZoneForm((f) => ({ ...f, radiusMeters: Number(e.target.value) }))}
                />
              </div>
              <textarea
                rows={2}
                className="resq-input text-xs"
                value={zoneForm.advisoryMessage}
                onChange={(e) => setZoneForm((f) => ({ ...f, advisoryMessage: e.target.value }))}
              />
              <p className="font-mono text-[11px] text-slate-500">
                Selected Center: {zoneCoords.lat}, {zoneCoords.lng}
              </p>
              <button type="submit" className="resq-btn-danger text-xs">
                Publish Zone & Notify Citizens
              </button>
            </form>

            <div className="lg:col-span-7 resq-card p-4">
              <ResQMap
                height="340px"
                hospitals={hospitals}
                shelters={shelters}
                zones={zones}
                selectedPoint={zoneCoords}
                onSelectLocation={setZoneCoords}
              />
            </div>
          </div>

          {/* Active Zones Table */}
          <div className="resq-card overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm">
              Configured Hazard Zones ({zones.length})
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2">Zone Name</th>
                  <th className="px-4 py-2">Hazard / Risk</th>
                  <th className="px-4 py-2">Radius</th>
                  <th className="px-4 py-2">Advisory</th>
                  <th className="px-4 py-2 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {zones.map((z) => (
                  <tr key={z._id}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{z.name}</td>
                    <td className="px-4 py-2.5">
                      <PriorityBadge level={z.riskLevel === 'moderate' ? 'medium' : z.riskLevel} />{' '}
                      <span className="ml-1 text-slate-600">{formatLabel(z.disasterType)}</span>
                    </td>
                    <td className="px-4 py-2.5 font-mono">{z.radiusMeters} m</td>
                    <td className="px-4 py-2.5 text-slate-600 max-w-md">{z.advisoryMessage}</td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        onClick={() => deleteZone(z._id)}
                        className="p-1.5 rounded text-red-700 hover:bg-red-50"
                        title="Delete zone"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Hospitals & Shelters Overview */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="resq-card overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm">
                Registered Hospitals ({hospitals.length})
              </div>
              <div className="divide-y divide-slate-100">
                {hospitals.map((h) => (
                  <div key={h._id} className="p-4 text-xs flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{h.name}</p>
                      <p className="text-slate-500">{h.address}</p>
                      <p className="mt-1">
                        Beds: <strong>{h.availableBeds}/{h.totalBeds}</strong> · ICU:{' '}
                        <strong>{h.icuBedsAvailable}</strong> · Ambulances:{' '}
                        <strong>{h.ambulancesAvailable}/{h.ambulancesTotal}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Capacity updated: {formatDateTime(h.lastCapacityUpdatedAt)}
                      </p>
                    </div>
                    <VerificationBadge status={h.verificationStatus} />
                  </div>
                ))}
              </div>
            </div>

            <div className="resq-card overflow-x-auto">
              <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm">
                Registered Relief Camps ({shelters.length})
              </div>
              <div className="divide-y divide-slate-100">
                {shelters.map((s) => (
                  <div key={s._id} className="p-4 text-xs flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-900">{s.name}</p>
                      <p className="text-slate-500">{s.address}</p>
                      <p className="mt-1">
                        Occupancy: <strong>{s.currentOccupancy}/{s.totalCapacity}</strong> · Food:{' '}
                        <strong>{formatLabel(s.foodStatus)}</strong> · Water:{' '}
                        <strong>{formatLabel(s.drinkingWaterStatus)}</strong>
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Capacity updated: {formatDateTime(s.lastCapacityUpdatedAt)}
                      </p>
                    </div>
                    <VerificationBadge status={s.verificationStatus} />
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
