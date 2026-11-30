import React, { useEffect } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Circle,
  Polyline,
  useMapEvents,
  useMap,
} from 'react-leaflet';
import L from 'leaflet';
import { AlertTriangle } from 'lucide-react';
import { DEFAULT_CENTER, formatLabel, formatDateTime, getEffectivePriority } from '../utils/constants';

function createDivIcon(color, label) {
  return L.divIcon({
    className: 'resq-custom-pin',
    html: `<div style="display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:${color};color:#fff;font-size:11px;font-weight:700;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.35);">${label}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  });
}

const ICONS = {
  incidentCritical: createDivIcon('#c81e1e', '!'),
  incidentHigh: createDivIcon('#ea580c', 'E'),
  incidentDefault: createDivIcon('#334155', 'E'),
  teamAvailable: createDivIcon('#1d4ed8', 'R'),
  teamMission: createDivIcon('#0f766e', 'R'),
  hospital: createDivIcon('#059669', 'H'),
  shelter: createDivIcon('#7c3aed', 'S'),
  picker: createDivIcon('#111827', '+'),
};

function MapClickHandler({ onSelectLocation }) {
  useMapEvents({
    click(e) {
      if (onSelectLocation) {
        onSelectLocation({
          lat: Number(e.latlng.lat.toFixed(6)),
          lng: Number(e.latlng.lng.toFixed(6)),
        });
      }
    },
  });
  return null;
}

function RecenterMap({ center }) {
  const map = useMap();
  useEffect(() => {
    if (center && center.length === 2 && !Number.isNaN(center[0]) && !Number.isNaN(center[1])) {
      map.setView(center, map.getZoom(), { animate: true });
    }
  }, [center, map]);
  return null;
}

/**
 * Multi-layer interactive GIS command map powered by React Leaflet & OpenStreetMap.
 */
export function ResQMap({
  center = DEFAULT_CENTER,
  zoom = 12,
  height = '420px',
  incidents = [],
  teams = [],
  liveTeamLocations = {},
  hospitals = [],
  shelters = [],
  zones = [],
  routes = [],
  routeSafetyWarning = '',
  selectedPoint = null,
  onSelectLocation = null,
  onIncidentClick = null,
  showLegend = true,
}) {
  const zoneColors = {
    critical: '#dc2626',
    high: '#ea580c',
    moderate: '#d97706',
  };

  return (
    <div className="space-y-2">
      {routeSafetyWarning && (
        <div className="rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <span>{routeSafetyWarning}</span>
        </div>
      )}

      <div className="rounded-lg overflow-hidden border border-slate-200 relative" style={{ height }}>
        <MapContainer center={center} zoom={zoom} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <RecenterMap center={center} />
          {onSelectLocation && <MapClickHandler onSelectLocation={onSelectLocation} />}

          {/* High-Risk Hazard Zones */}
          {zones.map((z) => {
            const coords = z.center?.coordinates;
            if (!coords) return null;
            const color = zoneColors[z.riskLevel] || '#ea580c';
            return (
              <Circle
                key={z._id}
                center={[coords[1], coords[0]]}
                radius={z.radiusMeters || 1200}
                pathOptions={{
                  color,
                  fillColor: color,
                  fillOpacity: 0.16,
                  weight: 1.5,
                  dashArray: '5, 5',
                }}
              >
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-red-700">{z.name}</p>
                    <p className="capitalize">
                      Risk: <strong>{z.riskLevel}</strong> ({formatLabel(z.disasterType)})
                    </p>
                    <p className="text-slate-600">{z.advisoryMessage}</p>
                  </div>
                </Popup>
              </Circle>
            );
          })}

          {/* OSRM Estimated Routes */}
          {routes.map((rt, idx) =>
            rt.polylineLatLng?.length ? (
              <Polyline
                key={rt.index ?? idx}
                positions={rt.polylineLatLng}
                pathOptions={{
                  color: idx === 0 ? '#111827' : '#64748b',
                  weight: idx === 0 ? 4 : 3,
                  dashArray: idx === 0 ? undefined : '6, 8',
                  opacity: idx === 0 ? 0.9 : 0.65,
                }}
              />
            ) : null
          )}

          {/* Selected Location Picker Pin */}
          {selectedPoint && (
            <Marker position={[selectedPoint.lat, selectedPoint.lng]} icon={ICONS.picker}>
              <Popup>
                <div className="text-xs">
                  <p className="font-semibold">Selected Location</p>
                  <p className="font-mono">
                    {selectedPoint.lat.toFixed(5)}, {selectedPoint.lng.toFixed(5)}
                  </p>
                </div>
              </Popup>
            </Marker>
          )}

          {/* Incidents */}
          {incidents.map((inc) => {
            const coords = inc.location?.coordinates;
            if (!coords) return null;
            const prio = getEffectivePriority(inc);
            const icon =
              prio === 'critical'
                ? ICONS.incidentCritical
                : prio === 'high'
                ? ICONS.incidentHigh
                : ICONS.incidentDefault;
            return (
              <Marker key={inc._id} position={[coords[1], coords[0]]} icon={icon}>
                <Popup>
                  <div className="text-xs space-y-1 min-w-[180px]">
                    <p className="font-mono font-bold text-slate-900">{inc.emergencyId}</p>
                    <p className="font-semibold text-slate-800">{inc.title}</p>
                    <p className="text-slate-600">
                      {formatLabel(inc.category)} • Priority: <strong className="uppercase">{prio}</strong>
                    </p>
                    <p className="text-slate-600">Status: {formatLabel(inc.status)}</p>
                    <p className="text-slate-500">Affected: {inc.affectedCount} | Injured: {inc.injuredCount}</p>
                    {onIncidentClick && (
                      <button
                        onClick={() => onIncidentClick(inc)}
                        className="mt-1 text-xs font-semibold text-red-700 underline"
                      >
                        Open Incident Details
                      </button>
                    )}
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Rescue Teams (merged with live Socket.IO coordinates) */}
          {teams.map((team) => {
            const live = liveTeamLocations[team._id];
            const coords = live?.coordinates || team.currentLocation?.coordinates;
            if (!coords) return null;
            const icon =
              team.availabilityStatus === 'on_mission' ? ICONS.teamMission : ICONS.teamAvailable;
            return (
              <Marker key={team._id} position={[coords[1], coords[0]]} icon={icon}>
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-blue-900">
                      {team.name} ({team.teamCode})
                    </p>
                    <p>Specialization: {formatLabel(team.specialization)}</p>
                    <p>Status: {formatLabel(team.availabilityStatus)}</p>
                    <p className="text-slate-500">
                      Updated: {formatDateTime(live?.lastLocationUpdate || team.lastLocationUpdate)}
                    </p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Hospitals */}
          {hospitals.map((h) => {
            const coords = h.location?.coordinates;
            if (!coords) return null;
            return (
              <Marker key={h._id} position={[coords[1], coords[0]]} icon={ICONS.hospital}>
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-emerald-800">{h.name}</p>
                    <p>Beds Available: <strong>{h.availableBeds}</strong> / {h.totalBeds} (ICU: {h.icuBedsAvailable})</p>
                    <p>Ambulances Ready: {h.ambulancesAvailable} / {h.ambulancesTotal}</p>
                    <p className="text-slate-500">Phone: {h.emergencyPhone || h.contactPhone}</p>
                    <p className="text-slate-400">Updated: {formatDateTime(h.lastCapacityUpdatedAt)}</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}

          {/* Relief Shelters */}
          {shelters.map((s) => {
            const coords = s.location?.coordinates;
            if (!coords) return null;
            return (
              <Marker key={s._id} position={[coords[1], coords[0]]} icon={ICONS.shelter}>
                <Popup>
                  <div className="text-xs space-y-1">
                    <p className="font-bold text-purple-800">{s.name}</p>
                    <p>Occupancy: <strong>{s.currentOccupancy}</strong> / {s.totalCapacity}</p>
                    <p>Food: {formatLabel(s.foodStatus)} • Water: {formatLabel(s.drinkingWaterStatus)}</p>
                    <p className="text-slate-500">Phone: {s.contactPhone}</p>
                    <p className="text-slate-400">Updated: {formatDateTime(s.lastCapacityUpdatedAt)}</p>
                  </div>
                </Popup>
              </Marker>
            );
          })}
        </MapContainer>
      </div>

      {showLegend && (
        <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 px-1">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-resq-red inline-block" /> Critical Incident
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-orange-600 inline-block" /> High Incident
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-blue-700 inline-block" /> Rescue Team
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-emerald-600 inline-block" /> Hospital
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full bg-purple-600 inline-block" /> Relief Camp
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-full border border-dashed border-red-600 bg-red-100 inline-block" /> High-Risk Zone
          </span>
        </div>
      )}
    </div>
  );
}
