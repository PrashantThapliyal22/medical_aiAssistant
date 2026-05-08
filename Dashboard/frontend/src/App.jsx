import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth }   from './contexts/AuthContext';
import { ToastProvider }           from './contexts/ToastContext';
import { ThemeProvider }           from './contexts/ThemeContext';
import DashboardLayout             from './components/layout/DashboardLayout';
import LoginPage                   from './pages/auth/LoginPage';
import RegisterPage                from './pages/auth/RegisterPage';
import ForgotPasswordPage          from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage           from './pages/auth/ResetPasswordPage';
import DashboardPage               from './pages/dashboard/DashboardPage';
import PatientsPage                from './pages/dashboard/PatientsPage';
import PatientDetailPage           from './pages/dashboard/PatientDetailPage';
import DoctorsPage                 from './pages/dashboard/DoctorsPage';
import DoctorSchedulePage          from './pages/dashboard/DoctorSchedulePage';
import AppointmentsPage            from './pages/dashboard/AppointmentsPage';
import BillingPage                 from './pages/dashboard/BillingPage';
import SettingsPage                from './pages/dashboard/SettingsPage';
import AuditPage                   from './pages/dashboard/AuditPage';
import SubscriptionPage            from './pages/dashboard/SubscriptionPage';
import StaffPage                   from './pages/dashboard/StaffPage';
import SuperAdminPage              from './pages/super/SuperAdminPage';

import './styles/global.css';
import './pages/dashboard/DashboardPage.css';
import './pages/dashboard/AuditPage.css';
import './pages/dashboard/SubscriptionPage.css';
import './pages/dashboard/PatientDetailPage.css';
import './pages/super/SuperAdminPage.css';

// Regular clinic users only — superadmin is redirected to /super
function PrivateRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-state">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role === 'superadmin') return <Navigate to="/super" replace />;
  return children;
}

// Superadmin only
function SuperRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading-state">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'superadmin') return <Navigate to="/dashboard" replace />;
  return children;
}

export default function App() {
  return (
    <ThemeProvider>
    <AuthProvider>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login"           element={<LoginPage />} />
            <Route path="/register"        element={<RegisterPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/reset-password"  element={<ResetPasswordPage />} />

            <Route path="/dashboard" element={
              <PrivateRoute>
                <DashboardLayout />
              </PrivateRoute>
            }>
              <Route index                    element={<DashboardPage />} />
              <Route path="patients"          element={<PatientsPage />} />
              <Route path="patients/:id"      element={<PatientDetailPage />} />
              <Route path="doctors"                  element={<DoctorsPage />} />
              <Route path="doctors/:id/schedule"    element={<DoctorSchedulePage />} />
              <Route path="appointments"      element={<AppointmentsPage />} />
              <Route path="billing"           element={<BillingPage />} />
              <Route path="settings"          element={<SettingsPage />} />
              <Route path="staff"             element={<StaffPage />} />
              <Route path="audit"             element={<AuditPage />} />
              <Route path="subscription"      element={<SubscriptionPage />} />
            </Route>

            <Route path="/super" element={
              <SuperRoute>
                <SuperAdminPage />
              </SuperRoute>
            } />

            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}
