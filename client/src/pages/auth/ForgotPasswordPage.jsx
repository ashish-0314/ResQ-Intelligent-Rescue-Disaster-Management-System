import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import api from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ErrorBanner } from '../../components/UI';

export function ForgotPasswordPage() {
  const { addToast } = useToast();
  const [step, setStep] = useState('request');
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoHint, setDemoHint] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleRequest = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      if (data.demoResetToken) {
        setToken(data.demoResetToken);
        setDemoHint(data.prototypeNote || '');
      }
      addToast(data.message, 'info');
      setStep('reset');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/reset-password', { token, newPassword });
      addToast(data.message, 'success');
      setStep('done');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-xl shadow-sm p-7">
        <Link to="/login" className="inline-flex items-center gap-1 text-xs text-slate-600 hover:text-slate-900">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sign In
        </Link>
        <div className="mt-4 flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-slate-800" />
          <h1 className="text-lg font-bold text-slate-900">Password Recovery</h1>
        </div>

        <ErrorBanner message={error} />

        {step === 'request' && (
          <form onSubmit={handleRequest} className="mt-4 space-y-4">
            <p className="text-xs text-slate-500">
              Enter your account email to generate a time-limited password reset token.
            </p>
            <input
              type="email"
              required
              className="resq-input"
              placeholder="you@resq-demo.local"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <button type="submit" disabled={loading} className="resq-btn-primary w-full">
              {loading ? 'Issuing Token...' : 'Request Reset Token'}
            </button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} className="mt-4 space-y-4">
            {demoHint && (
              <div className="p-3 rounded bg-amber-50 border border-amber-200 text-xs text-amber-900">
                {demoHint}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Reset Token</label>
              <input
                required
                className="resq-input font-mono text-xs"
                value={token}
                onChange={(e) => setToken(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">New Password (min 8 chars)</label>
              <input
                type="password"
                required
                minLength={8}
                className="resq-input"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
            </div>
            <button type="submit" disabled={loading} className="resq-btn-primary w-full">
              {loading ? 'Updating Password...' : 'Reset Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-emerald-700 font-medium">
              Your password has been reset successfully.
            </p>
            <Link to="/login" className="resq-btn-primary w-full">
              Return to Login
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
