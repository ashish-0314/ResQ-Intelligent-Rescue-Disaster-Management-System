import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_HOME, SPECIALIZATION_OPTIONS } from '../../utils/constants';
import { ErrorBanner } from '../../components/UI';

const REGISTER_ROLES = [
  { value: 'citizen', label: 'Citizen (Immediate Access)' },
  { value: 'rescue_team', label: 'Rescue Team (Requires Admin Approval)' },
  { value: 'volunteer', label: 'Volunteer (Requires Admin Approval)' },
  { value: 'hospital_admin', label: 'Hospital Administrator (Requires Admin Approval)' },
  { value: 'relief_camp_admin', label: 'Relief Camp Administrator (Requires Admin Approval)' },
];

export function RegisterPage() {
  const { register } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    fullName: '',
    email: '',
    password: '',
    phone: '',
    role: 'citizen',
    address: '',
    teamName: '',
    specialization: 'flood_rescue',
    vehicleType: '',
    skills: 'First Aid, Relief Distribution',
    preferredServiceArea: '',
    hospitalName: '',
    registrationNumber: '',
    campName: '',
    totalCapacity: 150,
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleChange = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const profileDetails = {};
      if (form.role === 'rescue_team') {
        profileDetails.teamName = form.teamName;
        profileDetails.specialization = form.specialization;
        profileDetails.vehicleType = form.vehicleType;
      } else if (form.role === 'volunteer') {
        profileDetails.skills = form.skills.split(',').map((s) => s.trim()).filter(Boolean);
        profileDetails.preferredServiceArea = form.preferredServiceArea;
      } else if (form.role === 'hospital_admin') {
        profileDetails.hospitalName = form.hospitalName;
        profileDetails.registrationNumber = form.registrationNumber;
      } else if (form.role === 'relief_camp_admin') {
        profileDetails.campName = form.campName;
        profileDetails.totalCapacity = Number(form.totalCapacity) || 150;
      }

      const res = await register({
        fullName: form.fullName,
        email: form.email,
        password: form.password,
        phone: form.phone,
        role: form.role,
        address: form.address,
        profileDetails,
      });

      addToast(res.message, 'success');
      navigate(ROLE_HOME[res.user.role] || '/citizen', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 py-10 px-4 flex items-center justify-center">
      <div className="max-w-xl w-full bg-white border border-slate-200 rounded-xl shadow-sm p-7">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-md bg-resq-red text-white flex items-center justify-center">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <span className="font-bold text-slate-900">ResQ Registration</span>
          </div>
          <Link to="/login" className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
          </Link>
        </div>

        <p className="mt-2 text-xs text-slate-500">
          Citizens receive immediate SOS reporting access. Operational responders require administrator verification.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <ErrorBanner message={error} />

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Account Role</label>
            <select
              className="resq-input"
              value={form.role}
              onChange={(e) => handleChange('role', e.target.value)}
            >
              {REGISTER_ROLES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
              <input
                required
                className="resq-input"
                value={form.fullName}
                onChange={(e) => handleChange('fullName', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
              <input
                required
                className="resq-input"
                placeholder="+91-00000-00000"
                value={form.phone}
                onChange={(e) => handleChange('phone', e.target.value)}
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                className="resq-input"
                value={form.email}
                onChange={(e) => handleChange('email', e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                className="resq-input"
                value={form.password}
                onChange={(e) => handleChange('password', e.target.value)}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Address / Service Sector</label>
            <input
              className="resq-input"
              placeholder="Locality, Ward, City"
              value={form.address}
              onChange={(e) => handleChange('address', e.target.value)}
            />
          </div>

          {form.role === 'rescue_team' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-800">Rescue Team Details</p>
              <div className="grid sm:grid-cols-2 gap-3">
                <input
                  className="resq-input"
                  placeholder="Unit / Team Name"
                  value={form.teamName}
                  onChange={(e) => handleChange('teamName', e.target.value)}
                />
                <select
                  className="resq-input"
                  value={form.specialization}
                  onChange={(e) => handleChange('specialization', e.target.value)}
                >
                  {SPECIALIZATION_OPTIONS.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              </div>
              <input
                className="resq-input"
                placeholder="Primary Rescue Vehicle (e.g., Motorized Boat + 4x4)"
                value={form.vehicleType}
                onChange={(e) => handleChange('vehicleType', e.target.value)}
              />
            </div>
          )}

          {form.role === 'volunteer' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-semibold text-slate-800">Volunteer Profile</p>
              <input
                className="resq-input"
                placeholder="Skills (comma-separated, e.g., First Aid, Boat Support)"
                value={form.skills}
                onChange={(e) => handleChange('skills', e.target.value)}
              />
              <input
                className="resq-input"
                placeholder="Preferred Service Area"
                value={form.preferredServiceArea}
                onChange={(e) => handleChange('preferredServiceArea', e.target.value)}
              />
            </div>
          )}

          {form.role === 'hospital_admin' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid sm:grid-cols-2 gap-3">
              <input
                className="resq-input"
                placeholder="Hospital Name"
                value={form.hospitalName}
                onChange={(e) => handleChange('hospitalName', e.target.value)}
              />
              <input
                className="resq-input"
                placeholder="Medical Registration Number"
                value={form.registrationNumber}
                onChange={(e) => handleChange('registrationNumber', e.target.value)}
              />
            </div>
          )}

          {form.role === 'relief_camp_admin' && (
            <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 grid sm:grid-cols-2 gap-3">
              <input
                className="resq-input"
                placeholder="Relief Camp / Shelter Name"
                value={form.campName}
                onChange={(e) => handleChange('campName', e.target.value)}
              />
              <input
                type="number"
                min={10}
                className="resq-input"
                placeholder="Total Capacity"
                value={form.totalCapacity}
                onChange={(e) => handleChange('totalCapacity', e.target.value)}
              />
            </div>
          )}

          <button type="submit" disabled={submitting} className="resq-btn-primary w-full py-2.5">
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
