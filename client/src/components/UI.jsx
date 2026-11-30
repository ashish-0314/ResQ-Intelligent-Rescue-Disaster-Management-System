import React from 'react';
import { Loader2, AlertCircle, Inbox, X } from 'lucide-react';
import { STATUS_META, PRIORITY_META, formatLabel } from '../utils/constants';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || {
    label: formatLabel(status),
    tone: 'bg-slate-100 text-slate-700 border-slate-200',
  };
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${meta.tone}`}>
      {meta.label}
    </span>
  );
}

export function PriorityBadge({ level }) {
  const meta = PRIORITY_META[level] || PRIORITY_META.medium;
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold uppercase tracking-wide border ${meta.tone}`}>
      {meta.label}
    </span>
  );
}

export function VerificationBadge({ status }) {
  const map = {
    approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    rejected: 'bg-red-50 text-red-700 border-red-200',
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${map[status] || map.pending}`}>
      {status}
    </span>
  );
}

export function StatCard({ label, value, sublabel, icon: Icon, accent = 'default' }) {
  const accentStyles = {
    default: 'text-slate-700 bg-slate-100',
    danger: 'text-resq-red bg-red-50',
    success: 'text-emerald-700 bg-emerald-50',
    warning: 'text-amber-700 bg-amber-50',
  };
  return (
    <div className="resq-card p-4 flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
        <p className="mt-1.5 text-2xl font-bold text-slate-900">{value}</p>
        {sublabel && <p className="mt-0.5 text-xs text-slate-500">{sublabel}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-lg ${accentStyles[accent] || accentStyles.default}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}

export function PageLoader({ label = 'Loading data...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-slate-500 gap-2.5">
      <Loader2 className="w-6 h-6 animate-spin text-slate-700" />
      <p className="text-sm">{label}</p>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-4 flex items-start justify-between gap-3 text-sm text-red-800">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button onClick={onRetry} className="text-xs font-semibold underline shrink-0">
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, action }) {
  return (
    <div className="resq-card p-10 text-center flex flex-col items-center">
      <Inbox className="w-9 h-9 text-slate-300 mb-3" />
      <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      {description && <p className="mt-1 text-xs text-slate-500 max-w-md">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger = false, onConfirm, onCancel, loading = false }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[10000] bg-slate-950/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-md w-full p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">{title}</h3>
          <button onClick={onCancel} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">{message}</p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button onClick={onCancel} disabled={loading} className="resq-btn-secondary">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            disabled={loading}
            className={danger ? 'resq-btn-danger' : 'resq-btn-primary'}
          >
            {loading ? 'Processing...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
