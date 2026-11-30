import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Siren,
  MapPin,
  Clock,
  CheckCircle2,
  FilePlus2,
  XCircle,
  Radio,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import {
  StatusBadge,
  PriorityBadge,
  PageLoader,
  ErrorBanner,
  EmptyState,
  ConfirmDialog,
} from '../../components/UI';
import { ResQMap } from '../../components/ResQMap';
import {
  DEFAULT_CENTER,
  formatDateTime,
  formatLabel,
  getEffectivePriority,
} from '../../utils/constants';

export function CitizenDashboard() {
  const { user } = useAuth();
  const { socket, liveTeamLocations, joinIncidentRoom, leaveIncidentRoom } = useSocket();
  const { addToast } = useToast();

  const [incidents, setIncidents] = useState([]);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // SOS states
  const [sosConfirmOpen, setSosConfirmOpen] = useState(false);
  const [sosCategory, setSosCategory] = useState('flood');
  const [sosSubmitting, setSosSubmitting] = useState(false);
  const [sosConfirmedIncident, setSosConfirmedIncident] = useState(null);

  // Selected incident detail & live tracking
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);

  const loadData = useCallback(async () => {
    setError('');
    try {
      const [incRes, zoneRes] = await Promise.all([
        api.get('/incidents?mine=true'),
        api.get('/high-risk-zones'),
      ]);
      setIncidents(incRes.data.data || []);
      setZones(zoneRes.data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Listen for live status updates on citizen's incidents
  useEffect(() => {
    if (!socket) return;
    const onUpdated = () => {
      loadData();
      if (selectedDetail?.incident?._id) {
        openDetail(selectedDetail.incident._id);
      }
    };
    socket.on('incident:updated', onUpdated);
    socket.on('mission:status:updated', onUpdated);
    return () => {
      socket.off('incident:updated', onUpdated);
      socket.off('mission:status:updated', onUpdated);
    };
  }, [socket, loadData, selectedDetail?.incident?._id]);

  // Join/leave socket room for selected incident to receive assigned rescue team live GPS
  useEffect(() => {
    const id = selectedDetail?.incident?._id;
    if (!id) return;
    joinIncidentRoom(id);
    return () => leaveIncidentRoom(id);
  }, [selectedDetail?.incident?._id, joinIncidentRoom, leaveIncidentRoom]);

  const openDetail = async (id) => {
    setDetailLoading(true);
    try {
      const { data } = await api.get(`/incidents/${id}`);
      setSelectedDetail(data.data);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDetailLoading(false);
    }
  };

  const triggerOneTapSOS = async () => {
    setSosSubmitting(true);
    setSosConfirmedIncident(null);

    const getCoords = () =>
      new Promise((resolve) => {
        if (!navigator.geolocation) {
          resolve({ lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1], fallback: true });
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            resolve({
              lat: Number(pos.coords.latitude.toFixed(6)),
              lng: Number(pos.coords.longitude.toFixed(6)),
              fallback: false,
            }),
          () => resolve({ lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1], fallback: true }),
          { timeout: 6000, enableHighAccuracy: true }
        );
      });

    try {
      const coords = await getCoords();
      const { data } = await api.post('/incidents', {
        isSOS: true,
        category: sosCategory,
        severity: 'critical',
        title: `URGENT SOS – ${formatLabel(sosCategory)} Emergency`,
        description: coords.fallback
          ? 'One-Tap SOS emergency triggered by citizen (GPS permission denied/unavailable; approximate district coordinates used).'
          : 'One-Tap SOS emergency triggered by citizen with verified browser GPS coordinates.',
        lat: coords.lat,
        lng: coords.lng,
        address: user?.address || 'Live GPS Location',
        affectedCount: 1,
        peopleTrapped: true,
        immediateLifeThreat: true,
        contactName: user?.fullName,
        contactPhone: user?.phone,
      });

      // ONLY display confirmation after backend HTTP 201 acknowledgement with Emergency ID
      if (data?.success && data?.data?.emergencyId) {
        setSosConfirmedIncident(data.data);
        setSosConfirmOpen(false);
        addToast(`SOS acknowledged: ${data.data.emergencyId}`, 'success');
        loadData();
      } else {
        throw new Error('Server did not return a valid Emergency ID.');
      }
    } catch (err) {
      // Never show false SOS confirmation on failure
      addToast(`SOS transmission failed: ${err.message}`, 'error', 7000);
    } finally {
      setSosSubmitting(false);
    }
  };

  const handleCancelIncident = async () => {
    if (!cancelTarget) return;
    try {
      await api.patch(`/incidents/${cancelTarget._id}/cancel`, {
        reason: 'Cancelled by reporting citizen',
      });
      addToast(`Incident ${cancelTarget.emergencyId} cancelled.`, 'info');
      setCancelTarget(null);
      loadData();
      if (selectedDetail?.incident?._id === cancelTarget._id) {
        openDetail(cancelTarget._id);
      }
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const trackedIncident = selectedDetail?.incident;
  const assignedTeam = trackedIncident?.assignedTeamId;
  const liveAssignedTeam = assignedTeam ? liveTeamLocations[assignedTeam._id] : null;
  const trackingMapTeams = assignedTeam ? [assignedTeam] : [];

  return (
    <DashboardLayout
      title="Citizen Emergency Portal"
      subtitle="Trigger immediate SOS alerts, track active rescues, and locate safe facilities"
      actions={
        <Link to="/citizen/report" className="resq-btn-primary">
          <FilePlus2 className="w-4 h-4" /> Detailed Report
        </Link>
      }
    >
      <div className="space-y-6">
        {/* Prominent SOS Action Banner */}
        <div className="resq-card border-l-4 border-l-resq-red p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-resq-red font-bold text-sm uppercase tracking-wider">
              <Siren className="w-4 h-4" /> Emergency Rapid Dispatch
            </div>
            <h2 className="text-lg font-bold text-slate-900">Need Immediate Rescue Assistance?</h2>
            <p className="text-xs text-slate-600 max-w-2xl">
              Press One-Tap SOS to transmit your GPS location directly to the ResQ Command Center,
              or submit a detailed report with photos, affected count, and map pin.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <select
              className="resq-input w-40"
              value={sosCategory}
              onChange={(e) => setSosCategory(e.target.value)}
              aria-label="SOS emergency category"
            >
              <option value="flood">Flood Rescue</option>
              <option value="fire">Fire Accident</option>
              <option value="medical">Medical Emergency</option>
              <option value="earthquake">Earthquake</option>
              <option value="building_collapse">Building Collapse</option>
              <option value="road_accident">Road Accident</option>
            </select>
            <button
              onClick={() => setSosConfirmOpen(true)}
              className="resq-btn-danger px-6 py-3 text-sm font-bold shadow-sm"
            >
              <Siren className="w-5 h-5" /> ONE-TAP SOS
            </button>
          </div>
        </div>

        {/* Backend-Acknowledged SOS Confirmation Screen */}
        {sosConfirmedIncident && (
          <div className="rounded-lg border-2 border-emerald-500 bg-emerald-50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-emerald-950">
                  SOS Acknowledged by ResQ Command Center
                </h3>
                <p className="mt-1 text-xs text-emerald-900">
                  Your unique Emergency ID is{' '}
                  <span className="font-mono font-bold bg-white px-2 py-0.5 rounded border border-emerald-300">
                    {sosConfirmedIncident.emergencyId}
                  </span>
                  . Recommended Priority:{' '}
                  <strong className="uppercase">
                    {sosConfirmedIncident.priorityRecommendation?.level}
                  </strong>
                  . Stay at a safe elevated position and keep your phone reachable.
                </p>
              </div>
            </div>
            <button
              onClick={() => openDetail(sosConfirmedIncident._id)}
              className="resq-btn-primary shrink-0"
            >
              Track Status Live
            </button>
          </div>
        )}

        <ErrorBanner message={error} onRetry={loadData} />

        {/* Active Hazard Warnings */}
        {zones.length > 0 && (
          <div className="resq-card p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2.5 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" /> Active District Hazard Advisories ({zones.length})
            </h3>
            <div className="grid md:grid-cols-3 gap-3">
              {zones.map((z) => (
                <div key={z._id} className="p-3 rounded-md border border-amber-200 bg-amber-50/50 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900">{z.name}</span>
                    <PriorityBadge level={z.riskLevel === 'moderate' ? 'medium' : z.riskLevel} />
                  </div>
                  <p className="mt-1 text-slate-600">{z.advisoryMessage}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* My Reports + Live Tracker Split View */}
        <div className="grid lg:grid-cols-12 gap-6">
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">My Emergency Reports ({incidents.length})</h2>
              <Link to="/citizen/facilities" className="text-xs font-medium text-slate-700 hover:underline inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" /> Nearby Hospitals & Shelters
              </Link>
            </div>

            {loading ? (
              <PageLoader label="Loading your emergency reports..." />
            ) : incidents.length === 0 ? (
              <EmptyState
                title="No emergency reports submitted"
                description="Use the One-Tap SOS button above for urgent help or submit a detailed emergency report."
                action={
                  <Link to="/citizen/report" className="resq-btn-primary">
                    Submit Emergency Report
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {incidents.map((inc) => {
                  const isSelected = trackedIncident?._id === inc._id;
                  const canCancel = !['resolved', 'rejected', 'cancelled'].includes(inc.status);
                  return (
                    <div
                      key={inc._id}
                      onClick={() => openDetail(inc._id)}
                      className={`resq-card p-4 cursor-pointer transition-colors ${
                        isSelected ? 'border-slate-900 ring-1 ring-slate-900' : 'hover:border-slate-300'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-slate-900">{inc.emergencyId}</span>
                        <div className="flex items-center gap-1.5">
                          <PriorityBadge level={getEffectivePriority(inc)} />
                          <StatusBadge status={inc.status} />
                        </div>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{inc.title}</h3>
                      <p className="mt-1 text-xs text-slate-600 line-clamp-2">{inc.description}</p>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" /> {formatDateTime(inc.createdAt)}
                        </span>
                        <div className="flex items-center gap-3">
                          <span>{formatLabel(inc.category)}</span>
                          {canCancel && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setCancelTarget(inc);
                              }}
                              className="text-red-700 hover:underline inline-flex items-center gap-0.5 font-medium"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Pane: Status Timeline & Live Assigned Team Map */}
          <div className="lg:col-span-6">
            {detailLoading ? (
              <PageLoader label="Loading live incident tracker..." />
            ) : !trackedIncident ? (
              <EmptyState
                title="Select an emergency report to track live progress"
                description="Click any of your reported emergencies to view verification status, timeline updates, and real-time rescue team tracking once assigned."
              />
            ) : (
              <div className="resq-card p-5 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="font-mono text-xs font-bold text-slate-500">{trackedIncident.emergencyId}</p>
                    <h3 className="text-base font-bold text-slate-900">{trackedIncident.title}</h3>
                    <p className="text-xs text-slate-500 mt-0.5">{trackedIncident.address}</p>
                  </div>
                  <StatusBadge status={trackedIncident.status} />
                </div>

                {assignedTeam && !['resolved', 'cancelled', 'rejected'].includes(trackedIncident.status) && (
                  <div className="rounded-md border border-blue-200 bg-blue-50 p-3 text-xs text-blue-950 flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold flex items-center gap-1.5">
                        <Radio className="w-3.5 h-3.5 text-blue-700" /> Assigned Unit: {assignedTeam.name} ({assignedTeam.teamCode})
                      </p>
                      <p className="mt-0.5 text-blue-800">
                        Leader: {assignedTeam.leaderName} • Contact: {assignedTeam.leaderPhone}
                      </p>
                      <p className="mt-0.5 text-[11px] text-blue-700">
                        Last GPS Ping: {formatDateTime(liveAssignedTeam?.lastLocationUpdate || assignedTeam.lastLocationUpdate)}
                      </p>
                    </div>
                  </div>
                )}

                <ResQMap
                  center={
                    trackedIncident.location?.coordinates
                      ? [trackedIncident.location.coordinates[1], trackedIncident.location.coordinates[0]]
                      : DEFAULT_CENTER
                  }
                  zoom={13}
                  height="260px"
                  incidents={[trackedIncident]}
                  teams={trackingMapTeams}
                  liveTeamLocations={liveTeamLocations}
                  zones={zones}
                  showLegend={false}
                />

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Status Timeline
                  </h4>
                  <ol className="space-y-2.5 border-l-2 border-slate-200 pl-4 ml-1">
                    {(selectedDetail.timeline || []).map((u) => (
                      <li key={u._id} className="relative text-xs">
                        <span className="absolute -left-[21px] top-1 w-2.5 h-2.5 rounded-full bg-charcoal-900 border-2 border-white" />
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">{formatLabel(u.newStatus)}</span>
                          <span className="text-[11px] text-slate-400">{formatDateTime(u.createdAt)}</span>
                        </div>
                        {u.note && <p className="text-slate-600 mt-0.5">{u.note}</p>}
                      </li>
                    ))}
                  </ol>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={sosConfirmOpen}
        danger
        loading={sosSubmitting}
        title="Confirm One-Tap Emergency SOS"
        message={`This will immediately transmit a CRITICAL ${formatLabel(sosCategory)} SOS alert with your current GPS coordinates to the ResQ Command Center. Confirmation will only be displayed once the server acknowledges your request.`}
        confirmLabel="Transmit SOS Now"
        onConfirm={triggerOneTapSOS}
        onCancel={() => setSosConfirmOpen(false)}
      />

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        danger
        title="Cancel Emergency Report"
        message={`Are you sure you want to cancel emergency report ${cancelTarget?.emergencyId}?`}
        confirmLabel="Cancel Report"
        onConfirm={handleCancelIncident}
        onCancel={() => setCancelTarget(null)}
      />
    </DashboardLayout>
  );
}
