import React, { useEffect, useState, useCallback, useRef } from 'react';
import {
  Radio,
  Navigation,
  CheckCircle2,
  XCircle,
  Play,
  Square,
  Send,
  Crosshair,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { ResQMap } from '../../components/ResQMap';
import {
  StatusBadge,
  PriorityBadge,
  PageLoader,
  ErrorBanner,
  EmptyState,
} from '../../components/UI';
import { formatDateTime, formatLabel, getEffectivePriority } from '../../utils/constants';

const NEXT_STAGE = {
  assigned: { next: 'accepted', label: 'Accept Mission' },
  accepted: { next: 'en_route', label: 'Mark En Route' },
  en_route: { next: 'arrived', label: 'Mark Arrived On-Site' },
  arrived: { next: 'rescue_in_progress', label: 'Start Rescue Operation' },
  rescue_in_progress: { next: 'completed', label: 'Submit Completion Report' },
};

export function RescueDashboard() {
  const { sendLocationUpdate, liveTeamLocations } = useSocket();
  const { addToast } = useToast();

  const [team, setTeam] = useState(null);
  const [assignments, setAssignments] = useState([]);
  const [routeData, setRouteData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [noteText, setNoteText] = useState('');
  const [completionForm, setCompletionForm] = useState({
    rescuedCount: 1,
    injuredAssisted: 0,
    summary: '',
    followUpRequired: false,
  });
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  // Live GPS & Demo Simulator state
  const [simulating, setSimulating] = useState(false);
  const [lastPingTime, setLastPingTime] = useState(null);
  const simTimerRef = useRef(null);

  const stopSimulation = useCallback(() => {
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setSimulating(false);
  }, []);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [tRes, aRes] = await Promise.all([api.get('/rescue-teams/me'), api.get('/assignments')]);
      const myTeam = tRes.data.data.team;
      const list = aRes.data.data || [];
      setTeam(myTeam);
      setAssignments(list);

      const active = list.find((a) =>
        ['assigned', 'accepted', 'en_route', 'arrived', 'rescue_in_progress'].includes(a.status)
      );
      if (!active) {
        stopSimulation();
        setRouteData(null);
      } else if (myTeam?.currentLocation?.coordinates && active.incidentId?.location?.coordinates) {
        const [oLng, oLat] = myTeam.currentLocation.coordinates;
        const [dLng, dLat] = active.incidentId.location.coordinates;
        try {
          const rRes = await api.get('/routing/calculate', {
            params: { originLat: oLat, originLng: oLng, destLat: dLat, destLng: dLng },
          });
          setRouteData(rRes.data.data);
        } catch {
          // Ignore route fetch failure
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [stopSimulation]);

  useEffect(() => {
    loadData();
    return () => stopSimulation();
  }, [loadData, stopSimulation]);

  const activeMission = assignments.find((a) =>
    ['assigned', 'accepted', 'en_route', 'arrived', 'rescue_in_progress'].includes(a.status)
  );

  const transitionMission = async (assignment, nextStatus, extra = {}) => {
    try {
      await api.patch(`/assignments/${assignment._id}/status`, {
        status: nextStatus,
        ...extra,
      });
      addToast(`Mission updated to ${formatLabel(nextStatus)}.`, 'success');
      if (nextStatus === 'completed' || nextStatus === 'rejected') {
        stopSimulation();
        setShowCompleteModal(false);
      }
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleReject = (assignment) => {
    const reason = window.prompt('Provide reason for declining this assignment:', 'Equipment unavailable / road blocked');
    if (!reason) return;
    transitionMission(assignment, 'rejected', { rejectionReason: reason });
  };

  const handleAddNote = async (e) => {
    e.preventDefault();
    if (!activeMission || !noteText.trim()) return;
    try {
      await api.post(`/assignments/${activeMission._id}/notes`, { note: noteText.trim() });
      setNoteText('');
      addToast('Mission note saved.', 'success');
      loadData();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const sendBrowserGPS = () => {
    if (!navigator.geolocation) {
      addToast('Geolocation not supported in this browser. Use Demo GPS Simulator instead.', 'warning');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const ack = await sendLocationUpdate(lat, lng, false);
        if (ack?.ok) {
          setLastPingTime(ack.lastLocationUpdate);
          addToast('Live GPS position transmitted via Socket.IO.', 'success');
        } else {
          await api.patch('/rescue-teams/me/location', { lat, lng });
          setLastPingTime(new Date().toISOString());
          addToast('GPS position updated via REST API.', 'success');
        }
      },
      () => addToast('GPS permission denied. You can run the Demo Route GPS Simulator.', 'warning')
    );
  };

  const startDemoGPSSimulation = () => {
    if (!activeMission) {
      addToast('Accept an active mission before starting GPS broadcast.', 'warning');
      return;
    }
    const pts = routeData?.primaryRoute?.polylineLatLng;
    if (!pts || pts.length < 2) {
      addToast('No route waypoints available yet for simulation.', 'warning');
      return;
    }

    stopSimulation();
    setSimulating(true);
    let idx = 0;
    const step = Math.max(1, Math.floor(pts.length / 15));

    simTimerRef.current = setInterval(async () => {
      if (idx >= pts.length) {
        stopSimulation();
        addToast('Simulated GPS reached destination coordinates.', 'info');
        return;
      }
      const [lat, lng] = pts[idx];
      const ack = await sendLocationUpdate(lat, lng, true);
      if (ack?.ok) {
        setLastPingTime(ack.lastLocationUpdate);
      }
      idx += step;
    }, 2500);

    addToast('Demo GPS broadcasting started (every 2.5s along estimated route).', 'info');
  };

  const liveTeam = team ? liveTeamLocations[team._id] : null;
  const mergedTeam = team
    ? {
        ...team,
        currentLocation: liveTeam
          ? { type: 'Point', coordinates: liveTeam.coordinates }
          : team.currentLocation,
      }
    : null;

  return (
    <DashboardLayout
      title="Rescue Team Mission Control"
      subtitle={team ? `${team.name} (${team.teamCode}) • ${formatLabel(team.specialization)}` : 'Loading unit...'}
    >
      {loading ? (
        <PageLoader label="Loading rescue unit missions..." />
      ) : (
        <div className="space-y-6">
          <ErrorBanner message={error} onRetry={loadData} />

          {/* Active Mission Panel */}
          {activeMission ? (
            <div className="grid lg:grid-cols-12 gap-6">
              <div className="lg:col-span-6 resq-card p-5 space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <span className="font-mono text-xs font-bold text-resq-red">
                      ACTIVE MISSION • {activeMission.incidentId?.emergencyId}
                    </span>
                    <h2 className="text-base font-bold text-slate-900 mt-0.5">
                      {activeMission.incidentId?.title}
                    </h2>
                    <p className="text-xs text-slate-500">{activeMission.incidentId?.address}</p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <PriorityBadge level={getEffectivePriority(activeMission.incidentId)} />
                    <StatusBadge status={activeMission.status} />
                  </div>
                </div>

                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded border border-slate-200">
                  {activeMission.incidentId?.description}
                </p>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Affected / Injured</span>
                    <strong>
                      {activeMission.incidentId?.affectedCount} / {activeMission.incidentId?.injuredCount}
                    </strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Contact</span>
                    <strong>{activeMission.incidentId?.contactPhone}</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Est. Route</span>
                    <strong>
                      {routeData?.primaryRoute
                        ? `${routeData.primaryRoute.distanceKm} km / ~${routeData.primaryRoute.durationMinutes}m`
                        : '—'}
                    </strong>
                  </div>
                </div>

                {/* Mission Workflow Controls */}
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-600">
                    Mission Workflow Action
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {NEXT_STAGE[activeMission.status] && (
                      <button
                        onClick={() => {
                          if (NEXT_STAGE[activeMission.status].next === 'completed') {
                            setCompletionForm({
                              rescuedCount: activeMission.incidentId?.affectedCount || 1,
                              injuredAssisted: activeMission.incidentId?.injuredCount || 0,
                              summary: '',
                              followUpRequired: false,
                            });
                            setShowCompleteModal(true);
                          } else {
                            transitionMission(activeMission, NEXT_STAGE[activeMission.status].next);
                          }
                        }}
                        className="resq-btn-primary text-xs"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {NEXT_STAGE[activeMission.status].label}
                      </button>
                    )}

                    {['assigned', 'accepted'].includes(activeMission.status) && (
                      <button
                        onClick={() => handleReject(activeMission)}
                        className="resq-btn-danger text-xs"
                      >
                        <XCircle className="w-4 h-4" /> Decline Mission
                      </button>
                    )}
                  </div>
                </div>

                {/* Live GPS Broadcast Controls */}
                <div className="p-4 rounded-lg border border-blue-200 bg-blue-50/50 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold text-blue-950 flex items-center gap-1.5">
                      <Radio className="w-4 h-4 text-blue-700" /> Live GPS Telemetry Broadcast
                    </p>
                    <span className="text-[11px] font-mono text-blue-800">
                      {lastPingTime ? `Last ping: ${formatDateTime(lastPingTime)}` : 'Idle'}
                    </span>
                  </div>
                  <p className="text-[11px] text-blue-900">
                    Transmits real-time coordinates to Command Center & authorized citizen tracker. Automatically terminates when mission completes.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={sendBrowserGPS} className="resq-btn-secondary py-1.5 text-xs">
                      <Crosshair className="w-3.5 h-3.5" /> Ping My GPS Once
                    </button>
                    {!simulating ? (
                      <button onClick={startDemoGPSSimulation} className="resq-btn-primary py-1.5 text-xs">
                        <Play className="w-3.5 h-3.5" /> Start Demo GPS Simulator
                      </button>
                    ) : (
                      <button onClick={stopSimulation} className="resq-btn-danger py-1.5 text-xs">
                        <Square className="w-3.5 h-3.5" /> Stop Simulator
                      </button>
                    )}
                  </div>
                </div>

                {/* Mission Notes */}
                <div className="space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Field Mission Notes</h3>
                  <form onSubmit={handleAddNote} className="flex gap-2">
                    <input
                      className="resq-input text-xs"
                      placeholder="Log field observation, road blockage, or medical status..."
                      value={noteText}
                      onChange={(e) => setNoteText(e.target.value)}
                    />
                    <button type="submit" className="resq-btn-secondary text-xs shrink-0">
                      <Send className="w-3.5 h-3.5" /> Log
                    </button>
                  </form>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {(activeMission.missionNotes || []).map((n, idx) => (
                      <div key={idx} className="text-xs p-2 rounded bg-slate-50 border border-slate-100">
                        <span className="font-semibold text-slate-800">{n.authorName}:</span>{' '}
                        <span className="text-slate-600">{n.note}</span>
                        <span className="text-[10px] text-slate-400 block">{formatDateTime(n.createdAt)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Mission Route Map */}
              <div className="lg:col-span-6 resq-card p-4 space-y-2">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Navigation className="w-4 h-4" /> Estimated Dispatch Route & Live Position
                </h3>
                <ResQMap
                  center={
                    activeMission.incidentId?.location?.coordinates
                      ? [
                          activeMission.incidentId.location.coordinates[1],
                          activeMission.incidentId.location.coordinates[0],
                        ]
                      : undefined
                  }
                  zoom={12}
                  height="460px"
                  incidents={[activeMission.incidentId]}
                  teams={mergedTeam ? [mergedTeam] : []}
                  liveTeamLocations={liveTeamLocations}
                  routes={routeData?.allRoutes || []}
                  routeSafetyWarning={routeData?.safetyWarning || ''}
                />
              </div>
            </div>
          ) : (
            <EmptyState
              title="No Active Mission Currently Assigned"
              description="Your rescue unit is standing by. New dispatch assignments from the Command Center will appear here in real time."
            />
          )}

          {/* Past / Historical Missions */}
          <div className="resq-card overflow-x-auto">
            <div className="px-4 py-3 border-b border-slate-200 font-bold text-sm text-slate-900">
              Mission History ({assignments.length})
            </div>
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                <tr>
                  <th className="px-4 py-2">Emergency ID</th>
                  <th className="px-4 py-2">Incident</th>
                  <th className="px-4 py-2">Status</th>
                  <th className="px-4 py-2">Assigned</th>
                  <th className="px-4 py-2">Completion Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((a) => (
                  <tr key={a._id}>
                    <td className="px-4 py-2.5 font-mono font-semibold">{a.incidentId?.emergencyId}</td>
                    <td className="px-4 py-2.5">{a.incidentId?.title}</td>
                    <td className="px-4 py-2.5"><StatusBadge status={a.status} /></td>
                    <td className="px-4 py-2.5 text-slate-500">{formatDateTime(a.createdAt)}</td>
                    <td className="px-4 py-2.5 text-slate-600">{a.completionReport?.summary || a.rejectionReason || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Completion Report Modal */}
      {showCompleteModal && activeMission && (
        <div className="fixed inset-0 z-[10000] bg-slate-950/50 flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              transitionMission(activeMission, 'completed', {
                completionReport: completionForm,
                note: completionForm.summary,
              });
            }}
            className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">Submit Rescue Completion Report</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">People Rescued</label>
                <input
                  type="number"
                  min={0}
                  required
                  className="resq-input"
                  value={completionForm.rescuedCount}
                  onChange={(e) => setCompletionForm((f) => ({ ...f, rescuedCount: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Injured Assisted</label>
                <input
                  type="number"
                  min={0}
                  required
                  className="resq-input"
                  value={completionForm.injuredAssisted}
                  onChange={(e) => setCompletionForm((f) => ({ ...f, injuredAssisted: Number(e.target.value) }))}
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Operation Summary</label>
              <textarea
                required
                rows={3}
                className="resq-input"
                placeholder="Describe evacuation outcome, destination shelter/hospital, residual hazards..."
                value={completionForm.summary}
                onChange={(e) => setCompletionForm((f) => ({ ...f, summary: e.target.value }))}
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700">
              <input
                type="checkbox"
                checked={completionForm.followUpRequired}
                onChange={(e) => setCompletionForm((f) => ({ ...f, followUpRequired: e.target.checked }))}
              />
              Follow-up medical or relief support required
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCompleteModal(false)} className="resq-btn-secondary">
                Cancel
              </button>
              <button type="submit" className="resq-btn-primary">
                Complete Mission
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
