import React, { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Activity,
  CheckCircle2,
  Shield,
  Users,
  Hospital,
  Home,
  Package,
  Megaphone,
  RefreshCw,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useSocket } from '../../context/SocketContext';
import { useToast } from '../../context/ToastContext';
import { StatCard, StatusBadge, PriorityBadge, PageLoader, ErrorBanner } from '../../components/UI';
import { ResQMap } from '../../components/ResQMap';
import { formatDateTime, formatLabel, getEffectivePriority } from '../../utils/constants';

export function AdminCommandCenter() {
  const navigate = useNavigate();
  const { socket, liveTeamLocations } = useSocket();
  const { addToast } = useToast();

  const [analytics, setAnalytics] = useState(null);
  const [incidents, setIncidents] = useState([]);
  const [teams, setTeams] = useState([]);
  const [hospitals, setHospitals] = useState([]);
  const [shelters, setShelters] = useState([]);
  const [zones, setZones] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Map layers toggle
  const [layers, setLayers] = useState({
    incidents: true,
    teams: true,
    hospitals: true,
    shelters: true,
    zones: true,
  });

  // Area warning broadcast modal
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [warningForm, setWarningForm] = useState({
    title: '',
    message: '',
    severity: 'critical',
  });
  const [broadcasting, setBroadcasting] = useState(false);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [aRes, iRes, tRes, hRes, sRes, zRes] = await Promise.all([
        api.get('/analytics/dashboard'),
        api.get('/incidents?limit=40'),
        api.get('/rescue-teams'),
        api.get('/hospitals'),
        api.get('/shelters'),
        api.get('/high-risk-zones'),
      ]);
      setAnalytics(aRes.data.data);
      setIncidents(iRes.data.data || []);
      setTeams(tRes.data.data || []);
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

  useEffect(() => {
    if (!socket) return;
    const refresh = () => loadAll();
    socket.on('incident:created', refresh);
    socket.on('incident:updated', refresh);
    socket.on('mission:status:updated', refresh);
    return () => {
      socket.off('incident:created', refresh);
      socket.off('incident:updated', refresh);
      socket.off('mission:status:updated', refresh);
    };
  }, [socket, loadAll]);

  const sendAreaWarning = async (e) => {
    e.preventDefault();
    setBroadcasting(true);
    try {
      const { data } = await api.post('/notifications/broadcast-warning', warningForm);
      addToast(data.message, 'success');
      setBroadcastOpen(false);
      setWarningForm({ title: '', message: '', severity: 'critical' });
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setBroadcasting(false);
    }
  };

  const ov = analytics?.overview || {};
  const activeIncidentsList = incidents.filter(
    (i) => !['resolved', 'rejected', 'cancelled'].includes(i.status)
  );

  return (
    <DashboardLayout
      title="Admin Command Center"
      subtitle="Real-time disaster situational awareness, live team tracking, and dispatch overview"
      actions={
        <div className="flex items-center gap-2">
          <button onClick={loadAll} className="resq-btn-secondary py-1.5 text-xs">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button onClick={() => setBroadcastOpen(true)} className="resq-btn-danger py-1.5 text-xs">
            <Megaphone className="w-3.5 h-3.5" /> Broadcast Warning
          </button>
        </div>
      }
    >
      {loading ? (
        <PageLoader label="Initializing Command Center telemetry..." />
      ) : (
        <div className="space-y-6">
          <ErrorBanner message={error} onRetry={loadAll} />

          {/* KPI Statistics Grid */}
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3.5">
            <StatCard label="Total Incidents" value={ov.totalIncidents ?? 0} sublabel={`${ov.activeIncidents ?? 0} active`} icon={AlertTriangle} />
            <StatCard label="Critical Active" value={ov.criticalIncidents ?? 0} sublabel="Immediate attention" icon={Activity} accent="danger" />
            <StatCard label="Resolved" value={ov.resolvedIncidents ?? 0} sublabel={`Avg ETA ${ov.avgResponseMinutes ?? 0}m`} icon={CheckCircle2} accent="success" />
            <StatCard label="Rescue Teams" value={`${ov.availableTeams ?? 0} Free`} sublabel={`${ov.busyTeams ?? 0} on mission`} icon={Shield} />
            <StatCard label="Volunteers" value={ov.registeredVolunteers ?? 0} sublabel={`${ov.pendingApprovals ?? 0} pending approvals`} icon={Users} accent={ov.pendingApprovals > 0 ? 'warning' : 'default'} />
            <StatCard label="Hospitals Open" value={ov.availableHospitals ?? 0} sublabel="Accepting patients" icon={Hospital} accent="success" />
            <StatCard label="Shelters Open" value={ov.availableShelters ?? 0} sublabel="Active relief camps" icon={Home} />
            <StatCard label="Resource SKUs" value={ov.totalResources ?? 0} sublabel={`${ov.lowStockResources ?? 0} low/out of stock`} icon={Package} accent={ov.lowStockResources > 0 ? 'warning' : 'default'} />
          </div>

          {/* Interactive Tactical GIS Map */}
          <div className="resq-card p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Live Operations Map</h2>
                <p className="text-xs text-slate-500">
                  Real-time emergency pins, moving GPS rescue teams, medical capacity, shelters, and active hazard zones
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  ['incidents', 'Emergencies'],
                  ['teams', 'Rescue Teams'],
                  ['hospitals', 'Hospitals'],
                  ['shelters', 'Relief Camps'],
                  ['zones', 'Hazard Zones'],
                ].map(([key, label]) => (
                  <label
                    key={key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-slate-200 bg-slate-50 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={layers[key]}
                      onChange={(e) => setLayers((l) => ({ ...l, [key]: e.target.checked }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </div>

            <ResQMap
              height="440px"
              incidents={layers.incidents ? activeIncidentsList : []}
              teams={layers.teams ? teams : []}
              liveTeamLocations={liveTeamLocations}
              hospitals={layers.hospitals ? hospitals : []}
              shelters={layers.shelters ? shelters : []}
              zones={layers.zones ? zones : []}
              onIncidentClick={(inc) => navigate(`/admin/incidents?selected=${inc._id}`)}
            />
          </div>

          {/* Active Priority Queue Table */}
          <div className="resq-card overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900">
                Active Emergencies Queue ({activeIncidentsList.length})
              </h2>
              <Link to="/admin/incidents" className="text-xs font-semibold text-resq-red hover:underline">
                Open Full Dispatch Console →
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5">Emergency ID</th>
                    <th className="px-4 py-2.5">Incident</th>
                    <th className="px-4 py-2.5">Category</th>
                    <th className="px-4 py-2.5">Priority</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Assigned Team</th>
                    <th className="px-4 py-2.5">Reported</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {activeIncidentsList.slice(0, 10).map((inc) => (
                    <tr key={inc._id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">{inc.emergencyId}</td>
                      <td className="px-4 py-3 max-w-xs">
                        <p className="font-medium text-slate-900 truncate">{inc.title}</p>
                        <p className="text-slate-500 truncate">{inc.address}</p>
                      </td>
                      <td className="px-4 py-3">{formatLabel(inc.category)}</td>
                      <td className="px-4 py-3">
                        <PriorityBadge level={getEffectivePriority(inc)} />
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={inc.status} />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {inc.assignedTeamId?.name || <span className="text-amber-700">Unassigned</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-500">{formatDateTime(inc.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <Link
                          to={`/admin/incidents?selected=${inc._id}`}
                          className="font-semibold text-slate-900 hover:underline"
                        >
                          Manage
                        </Link>
                      </td>
                    </tr>
                  ))}
                  {activeIncidentsList.length === 0 && (
                    <tr>
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                        No active emergencies currently open.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Broadcast Area Warning Modal */}
      {broadcastOpen && (
        <div className="fixed inset-0 z-[10000] bg-slate-950/50 flex items-center justify-center p-4">
          <form onSubmit={sendAreaWarning} className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-md w-full p-5 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Broadcast Emergency Area Warning</h3>
            <p className="text-xs text-slate-500">
              Sends an immediate Socket.IO and persistent alert to citizens, rescue teams, and volunteers.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Alert Title</label>
              <input
                required
                className="resq-input"
                placeholder="e.g., Periyar Dam Shutter Release Warning"
                value={warningForm.title}
                onChange={(e) => setWarningForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Severity</label>
              <select
                className="resq-input"
                value={warningForm.severity}
                onChange={(e) => setWarningForm((f) => ({ ...f, severity: e.target.value }))}
              >
                <option value="critical">Critical</option>
                <option value="warning">Warning</option>
                <option value="info">Advisory</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Advisory Message</label>
              <textarea
                required
                rows={3}
                className="resq-input"
                placeholder="Evacuation instructions and safe zones..."
                value={warningForm.message}
                onChange={(e) => setWarningForm((f) => ({ ...f, message: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setBroadcastOpen(false)} className="resq-btn-secondary">
                Cancel
              </button>
              <button type="submit" disabled={broadcasting} className="resq-btn-danger">
                {broadcasting ? 'Broadcasting...' : 'Send Warning'}
              </button>
            </div>
          </form>
        </div>
      )}
    </DashboardLayout>
  );
}
