import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ROLE_HOME } from './utils/constants';
import { ProtectedRoute } from './routes/ProtectedRoute';

import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/auth/ForgotPasswordPage';
import { ProfilePage } from './pages/auth/ProfilePage';

import { CitizenDashboard } from './pages/citizen/CitizenDashboard';
import { ReportEmergencyPage } from './pages/citizen/ReportEmergencyPage';
import { NearbyFacilitiesPage } from './pages/citizen/NearbyFacilitiesPage';

import { AdminCommandCenter } from './pages/admin/AdminCommandCenter';
import { AdminIncidentsPage } from './pages/admin/AdminIncidentsPage';
import { AdminUsersPage } from './pages/admin/AdminUsersPage';
import { AdminResourcesPage } from './pages/admin/AdminResourcesPage';
import { AdminFacilitiesZonesPage } from './pages/admin/AdminFacilitiesZonesPage';
import { AdminVolunteersPage } from './pages/admin/AdminVolunteersPage';
import { AdminAnalyticsPage } from './pages/admin/AdminAnalyticsPage';
import { AdminAuditLogsPage } from './pages/admin/AdminAuditLogsPage';

import { RescueDashboard } from './pages/rescue/RescueDashboard';
import { RescueTeamManagementPage } from './pages/rescue/RescueTeamManagementPage';
import { VolunteerDashboard } from './pages/volunteer/VolunteerDashboard';
import { HospitalDashboard } from './pages/hospital/HospitalDashboard';
import { ShelterDashboard } from './pages/shelter/ShelterDashboard';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={ROLE_HOME[user.role] || '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeRedirect />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      {/* Shared authenticated profile */}
      <Route
        path="/profile"
        element={
          <ProtectedRoute>
            <ProfilePage />
          </ProtectedRoute>
        }
      />

      {/* Citizen Routes */}
      <Route
        path="/citizen"
        element={
          <ProtectedRoute allowedRoles={['citizen']}>
            <CitizenDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/citizen/report"
        element={
          <ProtectedRoute allowedRoles={['citizen']}>
            <ReportEmergencyPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/citizen/facilities"
        element={
          <ProtectedRoute allowedRoles={['citizen', 'rescue_team', 'volunteer', 'admin']}>
            <NearbyFacilitiesPage />
          </ProtectedRoute>
        }
      />

      {/* Admin Command Center Routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminCommandCenter />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/incidents"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminIncidentsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/users"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminUsersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/resources"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminResourcesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/facilities"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminFacilitiesZonesPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/volunteers"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminVolunteersPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/analytics"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminAnalyticsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/audit-logs"
        element={
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminAuditLogsPage />
          </ProtectedRoute>
        }
      />

      {/* Rescue Team Routes */}
      <Route
        path="/rescue"
        element={
          <ProtectedRoute allowedRoles={['rescue_team']}>
            <RescueDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/rescue/team"
        element={
          <ProtectedRoute allowedRoles={['rescue_team']}>
            <RescueTeamManagementPage />
          </ProtectedRoute>
        }
      />

      {/* Volunteer Route */}
      <Route
        path="/volunteer"
        element={
          <ProtectedRoute allowedRoles={['volunteer']}>
            <VolunteerDashboard />
          </ProtectedRoute>
        }
      />

      {/* Hospital Admin Route */}
      <Route
        path="/hospital"
        element={
          <ProtectedRoute allowedRoles={['hospital_admin']}>
            <HospitalDashboard />
          </ProtectedRoute>
        }
      />

      {/* Relief Camp Admin Route */}
      <Route
        path="/shelter"
        element={
          <ProtectedRoute allowedRoles={['relief_camp_admin']}>
            <ShelterDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
