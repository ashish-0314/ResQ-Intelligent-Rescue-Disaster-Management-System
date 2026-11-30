import React, { useState } from 'react';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import api from '../../services/api';
import { VerificationBadge } from '../../components/UI';
import { ROLE_LABELS } from '../../utils/constants';

export function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { addToast } = useToast();

  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    phone: user?.phone || '',
    address: user?.address || '',
    browserAlerts: user?.notificationPreferences?.browserAlerts ?? true,
  });
  const [pwdForm, setPwdForm] = useState({ currentPassword: '', newPassword: '' });
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.patch('/auth/profile', {
        fullName: profileForm.fullName,
        phone: profileForm.phone,
        address: profileForm.address,
        notificationPreferences: { browserAlerts: profileForm.browserAlerts },
      });
      await refreshUser();
      addToast('Profile updated successfully.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setSavingPwd(true);
    try {
      await api.patch('/auth/change-password', pwdForm);
      setPwdForm({ currentPassword: '', newPassword: '' });
      addToast('Password changed successfully.', 'success');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <DashboardLayout title="Account & Security" subtitle="Manage personal contact details and password credentials">
      <div className="grid lg:grid-cols-2 gap-6 max-w-4xl">
        <form onSubmit={handleProfileSave} className="resq-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">Profile Details</h2>
              <p className="text-xs text-slate-500">
                Role: {ROLE_LABELS[user?.role]} • {user?.email}
              </p>
            </div>
            <VerificationBadge status={user?.verificationStatus} />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
            <input
              required
              className="resq-input"
              value={profileForm.fullName}
              onChange={(e) => setProfileForm((f) => ({ ...f, fullName: e.target.value }))}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Contact Phone</label>
            <input
              required
              className="resq-input"
              value={profileForm.phone}
              onChange={(e) => setProfileForm((f) => ({ ...f, phone: e.target.value }))}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Address</label>
            <input
              className="resq-input"
              value={profileForm.address}
              onChange={(e) => setProfileForm((f) => ({ ...f, address: e.target.value }))}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700">
            <input
              type="checkbox"
              checked={profileForm.browserAlerts}
              onChange={(e) => setProfileForm((f) => ({ ...f, browserAlerts: e.target.checked }))}
            />
            Allow browser desktop alerts (requires browser permission)
          </label>

          <button type="submit" disabled={savingProfile} className="resq-btn-primary">
            {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>

        <form onSubmit={handlePasswordChange} className="resq-card p-5 space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">Change Password</h2>
            <p className="text-xs text-slate-500">Use a strong password of at least 8 characters.</p>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              className="resq-input"
              value={pwdForm.currentPassword}
              onChange={(e) => setPwdForm((f) => ({ ...f, currentPassword: e.target.value }))}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">New Password</label>
            <input
              type="password"
              required
              minLength={8}
              className="resq-input"
              value={pwdForm.newPassword}
              onChange={(e) => setPwdForm((f) => ({ ...f, newPassword: e.target.value }))}
            />
          </div>

          <button type="submit" disabled={savingPwd} className="resq-btn-primary">
            {savingPwd ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>
    </DashboardLayout>
  );
}
