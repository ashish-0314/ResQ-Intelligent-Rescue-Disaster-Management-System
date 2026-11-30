import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Crosshair, Upload, CheckCircle2, ArrowLeft } from 'lucide-react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import api from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ResQMap } from '../../components/ResQMap';
import { ErrorBanner } from '../../components/UI';
import { CATEGORY_OPTIONS, VULNERABLE_OPTIONS, DEFAULT_CENTER } from '../../utils/constants';

export function ReportEmergencyPage() {
  const { user } = useAuth();
  const { addToast } = useToast();

  const [form, setForm] = useState({
    category: 'flood',
    severity: 'high',
    title: '',
    description: '',
    address: user?.address || '',
    affectedCount: 1,
    injuredCount: 0,
    peopleTrapped: false,
    immediateLifeThreat: false,
    vulnerableGroups: [],
    contactName: user?.fullName || '',
    contactPhone: user?.phone || '',
  });
  const [coords, setCoords] = useState({ lat: DEFAULT_CENTER[0], lng: DEFAULT_CENTER[1] });
  const [images, setImages] = useState([]);
  const [detectingGps, setDetectingGps] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState(null);

  const toggleVulnerable = (val) => {
    setForm((f) => ({
      ...f,
      vulnerableGroups: f.vulnerableGroups.includes(val)
        ? f.vulnerableGroups.filter((v) => v !== val)
        : [...f.vulnerableGroups, val],
    }));
  };

  const detectGPS = () => {
    if (!navigator.geolocation) {
      addToast('Browser geolocation is unavailable. Click on the map to pin location.', 'warning');
      return;
    }
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
        addToast('GPS coordinates detected successfully.', 'success');
        setDetectingGps(false);
      },
      () => {
        addToast('Location permission denied or unavailable. Please click on the map to select location manually.', 'warning');
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('category', form.category);
      fd.append('severity', form.severity);
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('address', form.address);
      fd.append('lat', String(coords.lat));
      fd.append('lng', String(coords.lng));
      fd.append('affectedCount', String(form.affectedCount));
      fd.append('injuredCount', String(form.injuredCount));
      fd.append('peopleTrapped', String(form.peopleTrapped));
      fd.append('immediateLifeThreat', String(form.immediateLifeThreat));
      fd.append('vulnerableGroups', JSON.stringify(form.vulnerableGroups));
      fd.append('contactName', form.contactName);
      fd.append('contactPhone', form.contactPhone);

      for (const file of images) {
        fd.append('images', file);
      }

      const { data } = await api.post('/incidents', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      if (data?.success && data?.data?.emergencyId) {
        setConfirmed(data.data);
        addToast(`Emergency report ${data.data.emergencyId} submitted.`, 'success');
      } else {
        throw new Error('Server failed to acknowledge emergency report.');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmed) {
    return (
      <DashboardLayout title="Emergency Report Submitted" subtitle="Backend acknowledgement received">
        <div className="max-w-xl mx-auto resq-card p-8 text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-bold text-slate-900">Emergency Logged Successfully</h2>
          <p className="text-sm text-slate-600">
            Your report has been received by the ResQ Command Center and queued for verification.
          </p>
          <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 inline-block">
            <p className="text-xs text-slate-500 uppercase">Unique Emergency ID</p>
            <p className="mt-1 text-2xl font-mono font-bold text-slate-900">{confirmed.emergencyId}</p>
            <p className="mt-1 text-xs text-slate-600">
              Recommended Priority:{' '}
              <strong className="uppercase">{confirmed.priorityRecommendation?.level}</strong> (Score:{' '}
              {confirmed.priorityRecommendation?.score}/100)
            </p>
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Link to="/citizen" className="resq-btn-primary">
              Track Emergency Live
            </Link>
            <button onClick={() => setConfirmed(null)} className="resq-btn-secondary">
              Submit Another Report
            </button>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout
      title="Submit Detailed Emergency Report"
      subtitle="Provide incident specifics, location pin, and optional scene photos"
      actions={
        <Link to="/citizen" className="resq-btn-secondary">
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </Link>
      }
    >
      <form onSubmit={handleSubmit} className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 resq-card p-5 space-y-4">
          <ErrorBanner message={error} />

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Emergency Category</label>
              <select
                className="resq-input"
                value={form.category}
                onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Perceived Severity</label>
              <select
                className="resq-input"
                value={form.severity}
                onChange={(e) => setForm((f) => ({ ...f, severity: e.target.value }))}
              >
                <option value="critical">Critical (Immediate Life Threat)</option>
                <option value="high">High (Urgent Rescue Needed)</option>
                <option value="medium">Medium (Assistance Required)</option>
                <option value="low">Low (Non-Critical Advisory)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Short Headline</label>
            <input
              required
              className="resq-input"
              placeholder="e.g., Family trapped on second floor due to floodwater rise"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Detailed Situation Description</label>
            <textarea
              required
              rows={4}
              className="resq-input"
              placeholder="Describe water level, hazards, access roads, medical needs, landmarks..."
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Number of Affected People</label>
              <input
                type="number"
                min={1}
                required
                className="resq-input"
                value={form.affectedCount}
                onChange={(e) => setForm((f) => ({ ...f, affectedCount: Number(e.target.value) }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Number of Injured People</label>
              <input
                type="number"
                min={0}
                required
                className="resq-input"
                value={form.injuredCount}
                onChange={(e) => setForm((f) => ({ ...f, injuredCount: Number(e.target.value) }))}
              />
            </div>
          </div>

          <div className="flex flex-wrap gap-5 pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-800">
              <input
                type="checkbox"
                checked={form.peopleTrapped}
                onChange={(e) => setForm((f) => ({ ...f, peopleTrapped: e.target.checked }))}
              />
              People are physically trapped / stranded
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-red-700">
              <input
                type="checkbox"
                checked={form.immediateLifeThreat}
                onChange={(e) => setForm((f) => ({ ...f, immediateLifeThreat: e.target.checked }))}
              />
              Immediate threat to life
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Vulnerable Persons Present</label>
            <div className="flex flex-wrap gap-2">
              {VULNERABLE_OPTIONS.map((v) => {
                const active = form.vulnerableGroups.includes(v.value);
                return (
                  <button
                    key={v.value}
                    type="button"
                    onClick={() => toggleVulnerable(v.value)}
                    className={`px-3 py-1 rounded-full text-xs border transition-colors ${
                      active
                        ? 'bg-charcoal-900 text-white border-charcoal-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Name</label>
              <input
                required
                className="resq-input"
                value={form.contactName}
                onChange={(e) => setForm((f) => ({ ...f, contactName: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
              <input
                required
                className="resq-input"
                value={form.contactPhone}
                onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Upload Emergency Photos (Optional, JPEG/PNG/WebP, max 5 files, 5MB each)
            </label>
            <label className="flex items-center justify-center gap-2 border border-dashed border-slate-300 rounded-lg p-3.5 text-xs text-slate-600 cursor-pointer hover:bg-slate-50">
              <Upload className="w-4 h-4" />
              <span>{images.length > 0 ? `${images.length} image(s) selected` : 'Click to attach images'}</span>
              <input
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setImages(Array.from(e.target.files || []).slice(0, 5))}
              />
            </label>
          </div>
        </div>

        {/* Right Location Column */}
        <div className="lg:col-span-5 space-y-4">
          <div className="resq-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900">Pin Emergency Location</h3>
              <button
                type="button"
                onClick={detectGPS}
                disabled={detectingGps}
                className="resq-btn-secondary py-1.5 text-xs"
              >
                <Crosshair className="w-3.5 h-3.5" />
                {detectingGps ? 'Detecting...' : 'Use My GPS'}
              </button>
            </div>
            <p className="text-xs text-slate-500">
              Click anywhere on the map to adjust the rescue pin precisely.
            </p>

            <ResQMap
              center={[coords.lat, coords.lng]}
              zoom={13}
              height="320px"
              selectedPoint={coords}
              onSelectLocation={setCoords}
              showLegend={false}
            />

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <label className="text-slate-500 block mb-0.5">Latitude</label>
                <input
                  type="number"
                  step="any"
                  className="resq-input font-mono text-xs"
                  value={coords.lat}
                  onChange={(e) => setCoords((c) => ({ ...c, lat: Number(e.target.value) }))}
                />
              </div>
              <div>
                <label className="text-slate-500 block mb-0.5">Longitude</label>
                <input
                  type="number"
                  step="any"
                  className="resq-input font-mono text-xs"
                  value={coords.lng}
                  onChange={(e) => setCoords((c) => ({ ...c, lng: Number(e.target.value) }))}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Address / Nearest Landmark</label>
              <input
                required
                className="resq-input"
                placeholder="Street name, ward, landmark"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
              />
            </div>

            <button type="submit" disabled={submitting} className="resq-btn-danger w-full py-2.5 text-sm font-semibold">
              {submitting ? 'Submitting to Command Center...' : 'Submit Emergency Report'}
            </button>
          </div>
        </div>
      </form>
    </DashboardLayout>
  );
}
