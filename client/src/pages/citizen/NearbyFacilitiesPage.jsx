import React, { useEffect, useState } from 'react';
import { Crosshair, Navigation, Hospital as HospitalIcon, Home } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ResQMap } from '../../components/ResQMap';
import { PageLoader, ErrorBanner } from '../../components/UI';
import { DEFAULT_CENTER, formatDateTime, formatLabel } from '../../utils/constants';

export function NearbyFacilitiesPage() {
  const { addToast } = useToast();
  const [coords, setCoords] = useState({ lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] });
  const [hospitals, setHospitals] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [zones, setZones] = useState([]);
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadFacilities = async (lat, lng) => {
    setLoading(true);
    setError('');
    try {
      const [hRes, sRes, zRes] = await Promise.all([
        api.get(`/hospitals?lat=${lat}&lng=${lng}&radiusKm=60`),
        api.get(`/shelters?lat=${lat}&lng=${lng}&radiusKm=60`),
        api.get('/high-risk-zones'),
      ]);
      setHospitals(hRes.data.data || []);
      setShelters(sRes.data.data || []);
      setZones(zRes.data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFacilities(coords.lat, coords.lng);
  }, [coords.lat, coords.lng]);

  const detectLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        addToast('Sorted nearby facilities using your GPS location.', 'success');
      },
      () => addToast('Location permission unavailable.', 'warning')
    );
  };

  const calculateRouteTo = async (destCoords, name) => {
    try {
      const { data } = await api.get('/routing/calculate', {
        params: {
          originLat: coords.lat,
          originLng: coords.lng,
          destLat: destCoords[1],
          destLng: destCoords[0],
          alternatives: true,
        },
      });
      setRouteData({ ...data.data, destinationName: name });
      addToast(
        `Estimated route to ${name}: ${data.data.primaryRoute.distanceKm} km (~${data.data.primaryRoute.durationMinutes} min).`,
        'info'
      );
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  return (
    <DashboardLayout
      title="Nearby Hospitals & Relief Camps"
      subtitle="Live capacity availability, distances, and estimated OSRM routes"
      actions={
        <button onClick={detectLocation} className="resq-btn-secondary">
          <Crosshair className="w-4 h-4" /> Use My GPS
        </button>
      }
    >
      <div className="space-y-6">
        <ErrorBanner message={error} onRetry={() => loadFacilities(coords.lat, coords.lng)} />

        <div className="resq-card p-4">
          <ResQMap
            center={[coords.lat, coords.lng]}
            zoom={12}
            height="360px"
            hospitals={hospitals}
            shelters={shelters}
            zones={zones}
            selectedPoint={coords}
            onSelectLocation={setCoords}
            routes={routeData?.allRoutes || []}
            routeSafetyWarning={routeData?.safetyWarning || ''}
          />
          {routeData && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700 bg-slate-50 px-3 py-2 rounded border border-slate-200">
              <span>
                Estimated route to <strong>{routeData.destinationName}</strong>:{' '}
                <strong>{routeData.primaryRoute.distanceKm} km</strong> (~
                {routeData.primaryRoute.durationMinutes} min) • Source: {routeData.source}
                {routeData.alternatives?.length > 0 &&
                  ` • ${routeData.alternatives.length} alternative route(s) displayed`}
              </span>
              <button onClick={() => setRouteData(null)} className="text-red-700 underline">
                Clear Route
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <PageLoader label="Finding nearby medical and relief facilities..." />
        ) : (
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Hospitals */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <HospitalIcon className="w-4 h-4 text-emerald-700" /> Verified Hospitals ({hospitals.length})
              </h2>
              {hospitals.map((h) => (
                <div key={h._id} className="resq-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{h.name}</h3>
                      <p className="text-xs text-slate-500">{h.address}</p>
                    </div>
                    {h.distanceKm !== undefined && (
                      <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {h.distanceKm} km
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded">
                    <div>
                      <span className="text-slate-500 block">Beds Free</span>
                      <strong>{h.availableBeds} / {h.totalBeds}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">ICU Free</span>
                      <strong>{h.icuBedsAvailable}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Ambulances</span>
                      <strong>{h.ambulancesAvailable} / {h.ambulancesTotal}</strong>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Updated: {formatDateTime(h.lastCapacityUpdatedAt)} • {h.emergencyPhone || h.contactPhone}</span>
                    <button
                      onClick={() => calculateRouteTo(h.location.coordinates, h.name)}
                      className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Show Route
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Relief Camps */}
            <div className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Home className="w-4 h-4 text-purple-700" /> Verified Relief Camps ({shelters.length})
              </h2>
              {shelters.map((s) => (
                <div key={s._id} className="resq-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">{s.name}</h3>
                      <p className="text-xs text-slate-500">{s.address}</p>
                    </div>
                    {s.distanceKm !== undefined && (
                      <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                        {s.distanceKm} km
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-3 gap-2 text-xs bg-slate-50 p-2.5 rounded">
                    <div>
                      <span className="text-slate-500 block">Occupancy</span>
                      <strong>{s.currentOccupancy} / {s.totalCapacity}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Food / Water</span>
                      <strong>{formatLabel(s.foodStatus)} / {formatLabel(s.drinkingWaterStatus)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Medical Aid</span>
                      <strong>{s.medicalFacilitiesAvailable ? 'Available' : 'Limited'}</strong>
                    </div>
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span>Updated: {formatDateTime(s.lastCapacityUpdatedAt)} • {s.contactPhone}</span>
                    <button
                      onClick={() => calculateRouteTo(s.location.coordinates, s.name)}
                      className="inline-flex items-center gap-1 font-semibold text-slate-900 hover:underline"
                    >
                      <Navigation className="w-3.5 h-3.5" /> Show Route
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
