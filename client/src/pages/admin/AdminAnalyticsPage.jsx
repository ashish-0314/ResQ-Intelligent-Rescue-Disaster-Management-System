import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
  Legend,
} from 'recharts';
import { Sparkles, Clock } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { PageLoader, ErrorBanner, StatCard } from '../../components/UI';
import { formatLabel } from '../../utils/constants';

export function AdminAnalyticsPage() {
  const { addToast } = useToast();
  const [data, setData] = useState(null);
  const [aiTrends, setAiTrends] = useState(null);
  const [loading, setLoading] = useState(true);
  const [aiLoading, setAiLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/analytics/dashboard')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const loadAiTrends = async () => {
    setAiLoading(true);
    try {
      const res = await api.get('/analytics/ai-trends');
      setAiTrends(res.data.data);
      addToast(`Trend summary generated (${res.data.data.source}).`, 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setAiLoading(false);
    }
  };

  if (loading) {
    return (
      <DashboardLayout title="Analytics & Operational Performance">
        <PageLoader label="Aggregating incident and dispatch metrics..." />
      </DashboardLayout>
    );
  }

  const categoryData = (data?.byCategory || []).map((c) => ({
    name: formatLabel(c._id),
    count: c.count,
  }));

  const teamPerfData = (data?.teamPerformance || []).map((t) => ({
    name: t.teamCode,
    missions: t.completedMissionsCount,
    avgMinutes: t.averageResponseMinutes,
  }));

  const rt = data?.responseTimeMetrics || {};

  return (
    <DashboardLayout
      title="Analytics & Disaster Pattern Intelligence"
      subtitle="Live MongoDB aggregations for category demand, monthly trends, rescue response times, and AI advisory insights"
      actions={
        <button onClick={loadAiTrends} disabled={aiLoading} className="resq-btn-primary text-xs">
          <Sparkles className="w-3.5 h-3.5" />
          {aiLoading ? 'Analyzing Trends...' : 'Generate AI Trend Report'}
        </button>
      }
    >
      <div className="space-y-6">
        <ErrorBanner message={error} />

        {/* Response Time Summary */}
        <div className="grid sm:grid-cols-3 gap-4">
          <StatCard
            label="Avg Dispatch-to-Arrival"
            value={`${Math.round(rt.avgResponseMinutes || 0)} min`}
            sublabel={`From ${rt.sampleSize || 0} completed arrival records`}
            icon={Clock}
          />
          <StatCard
            label="Fastest Recorded Arrival"
            value={`${Math.round(rt.minResponseMinutes || 0)} min`}
            sublabel="Observed operational minimum"
            icon={Clock}
            accent="success"
          />
          <StatCard
            label="Longest Recorded Arrival"
            value={`${Math.round(rt.maxResponseMinutes || 0)} min`}
            sublabel="Peak disaster congestion window"
            icon={Clock}
            accent="warning"
          />
        </div>

        {/* AI Historical Trend Advisory */}
        {aiTrends && (
          <div className="resq-card p-5 border-l-4 border-l-charcoal-900 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4" /> AI Historical Trend Summary (Advisory)
              </h2>
              <span className="text-[11px] font-mono text-slate-500">Engine: {aiTrends.source}</span>
            </div>
            <p className="text-xs text-slate-700 leading-relaxed">{aiTrends.executiveSummary}</p>
            <div className="grid md:grid-cols-2 gap-4 text-xs">
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">Observed Patterns</h3>
                <ul className="list-disc pl-5 text-slate-600 space-y-1">
                  {(aiTrends.keyPatterns || []).map((p, i) => (
                    <li key={i}>{p}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="font-semibold text-slate-900 mb-1">Preparedness Recommendations</h3>
                <ul className="list-disc pl-5 text-slate-600 space-y-1">
                  {(aiTrends.recommendedPreparednessActions || []).map((a, i) => (
                    <li key={i}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
            <p className="text-[11px] text-amber-800">{aiTrends.advisoryNotice}</p>
          </div>
        )}

        {/* Charts Grid */}
        <div className="grid lg:grid-cols-2 gap-6">
          <div className="resq-card p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Incidents by Disaster Category</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" name="Incidents" fill="#161b22" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="resq-card p-5">
            <h3 className="text-sm font-bold text-slate-900 mb-4">Monthly Incidents vs Resolutions</h3>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data?.monthlyIncidents || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line type="monotone" dataKey="total" name="Total Reported" stroke="#161b22" strokeWidth={2} />
                  <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#059669" strokeWidth={2} />
                  <Line type="monotone" dataKey="critical" name="Critical" stroke="#c81e1e" strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Rescue Team Performance Chart */}
        <div className="resq-card p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-4">Rescue Unit Mission Performance & Avg Response Time</h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={teamPerfData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="missions" name="Completed Missions" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="avgMinutes" name="Avg Response (min)" fill="#c81e1e" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
