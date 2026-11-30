import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  XCircle,
  Sparkles,
  Navigation,
  SlidersHorizontal,
  ShieldCheck,
  Search,
} from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  StatusBadge,
  PriorityBadge,
  PageLoader,
  ErrorBanner,
  EmptyState,
} from '../../components/UI';
import {
  CATEGORY_OPTIONS,
  formatDateTime,
  formatLabel,
  getEffectivePriority,
} from '../../utils/constants';

export function AdminIncidentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { addToast } = useToast();

  const [incidents, setIncidents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ status: '', category: '', search: '' });

  const [selectedId, setSelectedId] = useState(searchParams.get('selected') || '');
  const [detail, setDetail] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [includeUnavailable, setIncludeUnavailable] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);

  // Forms
  const [rejectReason, setRejectReason] = useState('');
  const [overrideForm, setOverrideForm] = useState({ level: 'critical', reason: '' });

  const loadIncidents = useCallback(async () => {
    setError('');
    try {
      const params = {};
      if (filters.status) params.status = filters.status;
      if (filters.category) params.category = filters.category;
      if (filters.search) params.search = filters.search;
      const { data } = await api.get('/incidents', { params });
      setIncidents(data.data || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  const loadDetail = useCallback(
    async (id) => {
      if (!id) return;
      try {
        const [detRes, recRes] = await Promise.all([
          api.get(`/incidents/${id}`),
          api.get(`/assignments/recommend/${id}?includeUnavailable=${includeUnavailable}`),
        ]);
        setDetail(detRes.data.data);
        setRecommendations(recRes.data.data || []);
      } catch (err) {
        addToast(err.message, 'error');
      }
    },
    [includeUnavailable, addToast]
  );

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const selectIncident = (id) => {
    setSelectedId(id);
    setSearchParams({ selected: id });
    setRejectReason('');
  };

  const handleVerify = async (action) => {
    if (action === 'reject' && !rejectReason.trim()) {
      addToast('Please enter a rejection reason first.', 'warning');
      return;
    }
    setActionBusy(true);
    try {
      await api.patch(`/incidents/${selectedId}/verify`, {
        action,
        rejectionReason: rejectReason,
      });
      addToast(`Incident ${action} completed.`, 'success');
      await Promise.all([loadIncidents(), loadDetail(selectedId)]);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleOverridePriority = async (e) => {
    e.preventDefault();
    setActionBusy(true);
    try {
      await api.patch(`/incidents/${selectedId}/priority`, {
        level: overrideForm.level,
        severity: overrideForm.level,
        reason: overrideForm.reason,
      });
      addToast('Priority override recorded.', 'success');
      setOverrideForm((f) => ({ ...f, reason: '' }));
      await Promise.all([loadIncidents(), loadDetail(selectedId)]);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAiAnalyze = async () => {
    setActionBusy(true);
    try {
      const { data } = await api.post(`/incidents/${selectedId}/ai-analyze`);
      addToast(`Advisory AI analysis completed (${data.data.source}).`, 'success');
      await loadDetail(selectedId);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const handleAssignTeam = async (rec, allowReassign = false) => {
    setActionBusy(true);
    try {
      await api.post('/assignments', {
        incidentId: selectedId,
        teamId: rec.team._id,
        allowReassign,
        recommendationSnapshot: {
          score: rec.score,
          distanceKm: rec.distanceKm,
          estimatedMinutes: rec.estimatedMinutes,
          specializationMatch: rec.specializationMatch,
          reasons: rec.reasons,
        },
      });
      addToast(`Assigned ${rec.team.name} to incident.`, 'success');
      await Promise.all([loadIncidents(), loadDetail(selectedId)]);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setActionBusy(false);
    }
  };

  const inc = detail?.incident;
  const livePrio = detail?.livePriority || inc?.priorityRecommendation;

  return (
    <DashboardLayout
      title="Incidents & Intelligent Dispatch"
      subtitle="Verify reports, inspect explainable priority scoring, invoke AI advisory analysis, and dispatch optimal rescue units"
    >
      <div className="space-y-4">
        {/* Filters */}
        <div className="resq-card p-3.5 flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              className="resq-input pl-9"
              placeholder="Search by Emergency ID, headline, address..."
              value={filters.search}
              onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
            />
          </div>
          <select
            className="resq-input w-44"
            value={filters.category}
            onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
          >
            <option value="">All Categories</option>
            {CATEGORY_OPTIONS.map((c) => (
              <option key={c.value} value={c.value}>{c.label}</option>
            ))}
          </select>
          <select
            className="resq-input w-48"
            value={filters.status}
            onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
          >
            <option value="">All Statuses</option>
            <option value="submitted">Submitted</option>
            <option value="under_verification">Under Verification</option>
            <option value="awaiting_assignment">Awaiting Assignment</option>
            <option value="team_assigned">Team Assigned</option>
            <option value="team_en_route">Team En Route</option>
            <option value="rescue_in_progress">Rescue in Progress</option>
            <option value="resolved">Resolved</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>

        <ErrorBanner message={error} onRetry={loadIncidents} />

        <div className="grid lg:grid-cols-12 gap-5">
          {/* Incident List */}
          <div className="lg:col-span-5 space-y-2.5 max-h-[75vh] overflow-y-auto pr-1">
            {loading ? (
              <PageLoader label="Loading incidents..." />
            ) : incidents.length === 0 ? (
              <EmptyState title="No incidents match filters" description="Try clearing your search or status filter." />
            ) : (
              incidents.map((item) => (
                <div
                  key={item._id}
                  onClick={() => selectIncident(item._id)}
                  className={`resq-card p-3.5 cursor-pointer transition-colors ${
                    selectedId === item._id
                      ? 'border-charcoal-900 ring-1 ring-charcoal-900'
                      : 'hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs font-bold text-slate-900">{item.emergencyId}</span>
                    <div className="flex items-center gap-1.5">
                      <PriorityBadge level={getEffectivePriority(item)} />
                      <StatusBadge status={item.status} />
                    </div>
                  </div>
                  <p className="mt-1 text-sm font-semibold text-slate-900">{item.title}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      {formatLabel(item.category)} • {item.affectedCount} affected ({item.injuredCount} injured)
                    </span>
                    <span>{formatDateTime(item.createdAt)}</span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Dispatch & Operations Workbench */}
          <div className="lg:col-span-7">
            {!inc ? (
              <EmptyState
                title="Select an incident from the queue"
                description="Review priority justification, run advisory AI extraction, verify/reject reports, and assign the best-ranked rescue team."
              />
            ) : (
              <div className="resq-card p-5 space-y-5">
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-500">{inc.emergencyId}</span>
                      {inc.isSOS && (
                        <span className="px-2 py-0.5 rounded bg-resq-red text-white text-[10px] font-bold">
                          ONE-TAP SOS
                        </span>
                      )}
                    </div>
                    <h2 className="text-base font-bold text-slate-900 mt-0.5">{inc.title}</h2>
                    <p className="text-xs text-slate-500">
                      {inc.address} • Contact: {inc.contactName} ({inc.contactPhone})
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <PriorityBadge level={getEffectivePriority(inc)} />
                    <StatusBadge status={inc.status} />
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded border border-slate-200">
                  {inc.description}
                </p>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Affected</span>
                    <strong>{inc.affectedCount}</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Injured</span>
                    <strong>{inc.injuredCount}</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Trapped</span>
                    <strong>{inc.peopleTrapped ? 'YES' : 'No'}</strong>
                  </div>
                  <div className="p-2.5 rounded bg-slate-50 border border-slate-200">
                    <span className="text-slate-500 block">Vulnerable</span>
                    <strong>{inc.vulnerableGroups?.length ? inc.vulnerableGroups.join(', ') : 'None'}</strong>
                  </div>
                </div>

                {/* Uploaded Incident Photos */}
                {inc.images?.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {inc.images.map((img, i) => (
                      <a
                        key={i}
                        href={img.url}
                        target="_blank"
                        rel="noreferrer"
                        className="block w-24 h-20 rounded border border-slate-200 overflow-hidden"
                      >
                        <img src={img.url} alt="Incident evidence" className="w-full h-full object-cover" />
                      </a>
                    ))}
                  </div>
                )}

                {/* Verification Controls */}
                {['submitted', 'under_verification'].includes(inc.status) && (
                  <div className="p-4 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Incident Verification Decision
                    </h3>
                    <div className="flex flex-wrap gap-2">
                      <button
                        disabled={actionBusy}
                        onClick={() => handleVerify('verify')}
                        className="resq-btn-primary text-xs py-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify & Queue for Dispatch
                      </button>
                      <button
                        disabled={actionBusy}
                        onClick={() => handleVerify('under_verification')}
                        className="resq-btn-secondary text-xs py-1.5"
                      >
                        Mark Under Verification
                      </button>
                    </div>
                    <div className="flex gap-2">
                      <input
                        className="resq-input text-xs"
                        placeholder="Rejection reason (required if invalid/duplicate)..."
                        value={rejectReason}
                        onChange={(e) => setRejectReason(e.target.value)}
                      />
                      <button
                        disabled={actionBusy}
                        onClick={() => handleVerify('reject')}
                        className="resq-btn-danger text-xs shrink-0"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                )}

                {/* Explainable Priority Recommendation + Manual Override */}
                <div className="p-4 rounded-lg border border-slate-200 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5" /> Intelligent Priority Recommendation
                    </h3>
                    <span className="font-mono text-xs font-bold text-slate-900">
                      Score: {livePrio?.score ?? 0} / 100 ({livePrio?.level?.toUpperCase()})
                    </span>
                  </div>
                  <ul className="list-disc pl-5 text-xs text-slate-600 space-y-0.5">
                    {(livePrio?.reasons || []).map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                  {inc.priorityOverride?.level && (
                    <div className="text-xs p-2.5 rounded bg-amber-50 border border-amber-200 text-amber-900">
                      <strong>Admin Override Active:</strong> Set to{' '}
                      <strong className="uppercase">{inc.priorityOverride.level}</strong> — Reason:{' '}
                      {inc.priorityOverride.reason}
                    </div>
                  )}
                  <form onSubmit={handleOverridePriority} className="flex flex-wrap sm:flex-nowrap gap-2 pt-1">
                    <select
                      className="resq-input w-32 text-xs"
                      value={overrideForm.level}
                      onChange={(e) => setOverrideForm((f) => ({ ...f, level: e.target.value }))}
                    >
                      <option value="critical">Critical</option>
                      <option value="high">High</option>
                      <option value="medium">Medium</option>
                      <option value="low">Low</option>
                    </select>
                    <input
                      required
                      className="resq-input text-xs flex-1"
                      placeholder="Override justification reason..."
                      value={overrideForm.reason}
                      onChange={(e) => setOverrideForm((f) => ({ ...f, reason: e.target.value }))}
                    />
                    <button type="submit" disabled={actionBusy} className="resq-btn-secondary text-xs shrink-0">
                      Override
                    </button>
                  </form>
                </div>

                {/* Advisory AI Analysis */}
                <div className="p-4 rounded-lg border border-slate-200 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-slate-700" /> AI-Assisted Emergency Analysis (Advisory)
                    </h3>
                    <button
                      disabled={actionBusy}
                      onClick={handleAiAnalyze}
                      className="resq-btn-secondary py-1 text-xs"
                    >
                      {inc.aiAnalysis?.summary ? 'Re-Run Analysis' : 'Run AI Analysis'}
                    </button>
                  </div>
                  {inc.aiAnalysis?.summary ? (
                    <div className="text-xs space-y-1.5 bg-slate-50 p-3 rounded border border-slate-200">
                      <p className="text-slate-800">{inc.aiAnalysis.summary}</p>
                      <p className="text-slate-600">
                        Suggested Category: <strong>{formatLabel(inc.aiAnalysis.suggestedCategory)}</strong> •
                        Suggested Severity: <strong className="uppercase">{inc.aiAnalysis.suggestedSeverity}</strong> •
                        Engine: <span className="font-mono">{inc.aiAnalysis.source}</span>
                      </p>
                      <p className="text-[11px] text-amber-800">{inc.aiAnalysis.advisoryNotice}</p>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      PII is automatically stripped before external Gemini calls; falls back to deterministic NLP if API key is unconfigured.
                    </p>
                  )}
                </div>

                {/* Intelligent Rescue Team Allocation */}
                {!['resolved', 'rejected', 'cancelled'].includes(inc.status) && (
                  <div className="p-4 rounded-lg border border-slate-200 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" /> Recommended Rescue Teams (Geospatial + Readiness Ranking)
                      </h3>
                      <label className="text-xs text-slate-600 inline-flex items-center gap-1.5">
                        <input
                          type="checkbox"
                          checked={includeUnavailable}
                          onChange={(e) => setIncludeUnavailable(e.target.checked)}
                        />
                        Include busy teams (for reassignment)
                      </label>
                    </div>

                    {recommendations.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No available approved rescue teams found within range. Enable “Include busy teams” to authorize reassignment.
                      </p>
                    ) : (
                      <div className="space-y-2.5">
                        {recommendations.map((rec) => {
                          const isBusy = rec.availabilityStatus !== 'available';
                          return (
                            <div
                              key={rec.team._id}
                              className="p-3 rounded-md border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                            >
                              <div className="space-y-1 text-xs">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-slate-900">
                                    {rec.team.name} ({rec.team.teamCode})
                                  </span>
                                  <span className="px-2 py-0.5 rounded bg-charcoal-900 text-white font-mono text-[10px]">
                                    Match {rec.score}/100
                                  </span>
                                  <span className="text-slate-500 capitalize">
                                    {formatLabel(rec.team.specialization)} ({rec.specializationMatch})
                                  </span>
                                </div>
                                <p className="text-slate-600 flex flex-wrap items-center gap-2">
                                  <span className="inline-flex items-center gap-1">
                                    <Navigation className="w-3 h-3" /> {rec.roadDistanceKm ?? rec.distanceKm} km (~{rec.estimatedMinutes} min via {rec.routeSource})
                                  </span>
                                  <span>• Status: <strong>{formatLabel(rec.availabilityStatus)}</strong></span>
                                </p>
                                <p className="text-[11px] text-slate-500">{rec.reasons.join(' · ')}</p>
                              </div>
                              <button
                                disabled={actionBusy}
                                onClick={() => handleAssignTeam(rec, isBusy)}
                                className={isBusy ? 'resq-btn-danger text-xs shrink-0' : 'resq-btn-primary text-xs shrink-0'}
                              >
                                {isBusy ? 'Authorize Reassign' : 'Assign Team'}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
