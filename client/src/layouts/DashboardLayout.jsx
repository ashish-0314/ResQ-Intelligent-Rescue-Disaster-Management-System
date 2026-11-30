import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ShieldAlert,
  LayoutDashboard,
  AlertTriangle,
  Users,
  Package,
  BarChart3,
  FileText,
  MapPin,
  Radio,
  Hospital,
  Home,
  HeartHandshake,
  Bell,
  UserCircle,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  CheckCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useSocket } from '../context/SocketContext';
import { ROLE_LABELS, formatDateTime } from '../utils/constants';

const NAV_BY_ROLE = {
  citizen: [
    { to: '/citizen', label: 'Citizen SOS & Overview', icon: LayoutDashboard },
    { to: '/citizen/report', label: 'Report Emergency', icon: AlertTriangle },
    { to: '/citizen/facilities', label: 'Nearby Hospitals & Camps', icon: MapPin },
    { to: '/profile', label: 'Account & Security', icon: UserCircle },
  ],
  admin: [
    { to: '/admin', label: 'Command Center', icon: LayoutDashboard },
    { to: '/admin/incidents', label: 'Incidents & Dispatch', icon: AlertTriangle },
    { to: '/admin/users', label: 'Users & Approvals', icon: Users },
    { to: '/admin/resources', label: 'Resources & Inventory', icon: Package },
    { to: '/admin/facilities', label: 'Hospitals, Camps & Zones', icon: MapPin },
    { to: '/admin/volunteers', label: 'Volunteer Operations', icon: HeartHandshake },
    { to: '/admin/analytics', label: 'Analytics & AI Trends', icon: BarChart3 },
    { to: '/admin/audit-logs', label: 'Audit Logs', icon: FileText },
    { to: '/profile', label: 'Account & Security', icon: UserCircle },
  ],
  rescue_team: [
    { to: '/rescue', label: 'Mission Control & GPS', icon: Radio },
    { to: '/rescue/team', label: 'Unit, Equipment & Roster', icon: Users },
    { to: '/profile', label: 'Account & Security', icon: UserCircle },
  ],
  volunteer: [
    { to: '/volunteer', label: 'Volunteer Tasks & Profile', icon: HeartHandshake },
    { to: '/profile', label: 'Account & Security', icon: UserCircle },
  ],
  hospital_admin: [
    { to: '/hospital', label: 'Hospital Capacity Desk', icon: Hospital },
    { to: '/profile', label: 'Account & Security', icon: UserCircle },
  ],
  relief_camp_admin: [
    { to: '/shelter', label: 'Relief Camp & Inventory', icon: Home },
    { to: '/profile', label: 'Account & Security', icon: UserCircle },
  ],
};

export function DashboardLayout({ title, subtitle, actions, children }) {
  const { user, logout } = useAuth();
  const { connected, notifications, unreadCount, markNotificationRead, markAllRead } = useSocket();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const navItems = NAV_BY_ROLE[user?.role] || [];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const requestBrowserNotifications = async () => {
    if ('Notification' in window && window.Notification.permission === 'default') {
      await window.Notification.requestPermission();
    }
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 bg-charcoal-950 text-slate-200 border-r border-charcoal-800 shrink-0">
        <div className="h-16 px-5 flex items-center gap-2.5 border-b border-charcoal-800">
          <div className="w-8 h-8 rounded-md bg-resq-red flex items-center justify-center text-white shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <p className="font-bold text-white tracking-tight leading-none">ResQ</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Disaster Response Platform</p>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                  active
                    ? 'bg-charcoal-800 text-white border-l-2 border-resq-red'
                    : 'text-slate-300 hover:bg-charcoal-900 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-charcoal-800 space-y-3">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{user?.fullName}</p>
            <p className="text-slate-400 truncate">{ROLE_LABELS[user?.role]}</p>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-charcoal-900 hover:bg-charcoal-800 text-xs font-medium text-slate-200 border border-charcoal-700"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-[9000] lg:hidden flex">
          <div className="fixed inset-0 bg-slate-950/60" onClick={() => setSidebarOpen(false)} />
          <aside className="relative w-64 max-w-[80vw] bg-charcoal-950 text-slate-200 flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-charcoal-800">
              <div className="flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-resq-red" />
                <span className="font-bold text-white">ResQ</span>
              </div>
              <button onClick={() => setSidebarOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = location.pathname === item.to;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium ${
                      active ? 'bg-charcoal-800 text-white' : 'text-slate-300 hover:bg-charcoal-900'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-4 border-t border-charcoal-800">
              <button
                onClick={handleLogout}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-charcoal-900 text-xs font-medium text-slate-200"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Academic Prototype Banner */}
        <div className="bg-charcoal-900 text-slate-300 text-[11px] px-4 py-1.5 flex items-center justify-between gap-2">
          <span>
            <strong>Academic Prototype:</strong> ResQ is a B.Tech CSE capstone platform — not a certified emergency dispatch service. For real emergencies dial local emergency services.
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5 shrink-0 font-mono">
            {connected ? (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-300">LIVE</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5 text-amber-400" />
                <span className="text-amber-300">RECONNECTING</span>
              </>
            )}
          </span>
        </div>

        {/* Top Bar */}
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-3 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate">{title}</h1>
              {subtitle && <p className="text-xs text-slate-500 truncate">{subtitle}</p>}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {actions}

            {/* Notification Bell */}
            <div className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative p-2 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-resq-red text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-lg border border-slate-200 shadow-xl z-50 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-semibold text-slate-900">
                      Notifications ({unreadCount} unread)
                    </span>
                    <div className="flex items-center gap-2">
                      {'Notification' in window && window.Notification.permission === 'default' && (
                        <button
                          onClick={requestBrowserNotifications}
                          className="text-[11px] font-medium text-slate-600 hover:text-slate-900 underline"
                        >
                          Enable Browser Alerts
                        </button>
                      )}
                      {unreadCount > 0 && (
                        <button
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950"
                        >
                          <CheckCheck className="w-3.5 h-3.5" /> Read all
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="p-6 text-center text-xs text-slate-500">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <div
                          key={n._id}
                          onClick={() => !n.isRead && markNotificationRead(n._id)}
                          className={`p-3.5 text-xs cursor-pointer transition-colors ${
                            n.isRead ? 'bg-white text-slate-600' : 'bg-slate-50 text-slate-900'
                          } hover:bg-slate-100`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold">{n.title}</p>
                            {!n.isRead && <span className="w-2 h-2 rounded-full bg-resq-red mt-1 shrink-0" />}
                          </div>
                          <p className="mt-0.5 text-slate-600 leading-relaxed">{n.message}</p>
                          <p className="mt-1 text-[10px] text-slate-400">{formatDateTime(n.createdAt)}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Pending Verification Banner for Operational Roles */}
        {user && user.verificationStatus !== 'approved' && (
          <div className="bg-amber-50 border-b border-amber-200 px-4 lg:px-6 py-2.5 text-xs text-amber-900">
            <strong>Account Verification {user.verificationStatus.toUpperCase()}:</strong> Operational write actions remain restricted until an Administrator approves your {ROLE_LABELS[user.role]} registration.
            {user.rejectionReason && ` Reason: ${user.rejectionReason}`}
          </div>
        )}

        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
