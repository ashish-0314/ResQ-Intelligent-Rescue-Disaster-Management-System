import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowRight, KeyRound } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import { ROLE_HOME } from '../../utils/constants';
import { ErrorBanner } from '../../components/UI';

const DEMO_ACCOUNTS = [
  { label: 'Administrator', email: 'admin@resq-demo.local' },
  { label: 'Citizen', email: 'citizen@resq-demo.local' },
  { label: 'Rescue Team (Flood)', email: 'rescue.flood@resq-demo.local' },
  { label: 'Rescue Team (Med)', email: 'rescue.medical@resq-demo.local' },
  { label: 'Volunteer', email: 'volunteer@resq-demo.local' },
  { label: 'Hospital Admin', email: 'hospital@resq-demo.local' },
  { label: 'Relief Camp Admin', email: 'shelter@resq-demo.local' },
];

export function LoginPage() {
  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await login(email.trim(), password);
      addToast(`Signed in as ${res.user.fullName}`, 'success');
      navigate(ROLE_HOME[res.user.role] || '/citizen', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('Password@123');
    setError('');
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col justify-center py-10 px-4">
      <div className="max-w-4xl w-full mx-auto grid md:grid-cols-5 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        {/* Left Branding Panel */}
        <div className="md:col-span-2 bg-charcoal-950 text-white p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-md bg-resq-red flex items-center justify-center">
                <ShieldAlert className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-bold tracking-tight">ResQ</h1>
                <p className="text-xs text-slate-400">Intelligent Rescue Platform</p>
              </div>
            </div>

            <h2 className="mt-8 text-xl font-semibold leading-snug">
              Centralized Emergency Response & Disaster Coordination
            </h2>
            <p className="mt-3 text-xs text-slate-400 leading-relaxed">
              Connecting citizens, command coordinators, swift-water rescue teams, verified volunteers,
              hospitals, and relief camps with geospatial dispatch and live GPS telemetry.
            </p>
          </div>

          <div className="mt-8 pt-4 border-t border-charcoal-800 text-[11px] text-slate-400 leading-relaxed">
            <strong className="text-slate-200">Academic Capstone Prototype:</strong> Demonstrated with
            synthetic flood-rescue scenario data. Not a certified emergency dispatch service.
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="md:col-span-3 p-7">
          <h2 className="text-xl font-bold text-slate-900">Sign in to ResQ</h2>
          <p className="mt-1 text-xs text-slate-500">
            Access your role-authorized dashboard using your registered credentials.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <ErrorBanner message={error} />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                className="resq-input"
                placeholder="name@resq-demo.local"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-slate-700">Password</label>
                <Link to="/forgot-password" className="text-xs text-slate-600 hover:text-slate-900 underline">
                  Forgot password?
                </Link>
              </div>
              <input
                type="password"
                required
                className="resq-input"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button type="submit" disabled={submitting} className="resq-btn-primary w-full py-2.5">
              {submitting ? 'Authenticating...' : 'Sign In'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <p className="mt-4 text-xs text-slate-600 text-center">
            Need an account?{' '}
            <Link to="/register" className="font-semibold text-resq-red hover:underline">
              Register as Citizen or Responder
            </Link>
          </p>

          {/* Quick Demo Credentials Picker */}
          <div className="mt-6 pt-5 border-t border-slate-200">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-2">
              <KeyRound className="w-3.5 h-3.5" />
              <span>Quick-Fill Seeded Demo Accounts (Password: Password@123)</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => fillDemo(acc.email)}
                  className="text-left px-2.5 py-1.5 rounded border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] transition-colors"
                >
                  <span className="font-semibold text-slate-800 block">{acc.label}</span>
                  <span className="text-slate-500 font-mono truncate block">{acc.email}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
