import { useState, useEffect } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import Sidebar      from './Sidebar';
import GlobalSearch from '../common/GlobalSearch';
import { useTheme } from '../../contexts/ThemeContext';
import { api }      from '../../api/client';
import './DashboardLayout.css';

function ImpersonationBanner() {
  const clinicName  = sessionStorage.getItem('superadmin_clinic');
  const superToken  = sessionStorage.getItem('superadmin_token');
  if (!superToken) return null;

  const handleExit = () => {
    const token = superToken;
    sessionStorage.removeItem('superadmin_token');
    sessionStorage.removeItem('superadmin_clinic');
    localStorage.setItem('token', token);
    window.location.href = '/super';
  };

  return (
    <div className="impersonation-banner">
      <span className="impersonation-banner__icon">👁</span>
      <span className="impersonation-banner__text">
        Viewing <strong>{clinicName}</strong> as admin
      </span>
      <button className="impersonation-banner__exit" onClick={handleExit}>
        ← Exit to SuperAdmin
      </button>
    </div>
  );
}

function SubscriptionBanner({ status }) {
  const navigate = useNavigate();
  if (!status || status === 'active' || status === 'trialing') return null;

  const isCancelled = status === 'cancelled';
  const msg = isCancelled
    ? 'Your subscription has been cancelled — all features are disabled.'
    : 'Your free trial has expired — all features are disabled.';

  return (
    <div className="sub-banner sub-banner--blocked">
      <span>⚠ {msg}</span>
      <button className="sub-banner__btn" onClick={() => navigate('/dashboard/subscription')}>
        Renew / Upgrade →
      </button>
    </div>
  );
}

export default function DashboardLayout() {
  const [sidebarOpen,  setSidebarOpen]  = useState(false);
  const [subStatus,    setSubStatus]    = useState(null);
  const { theme, toggleTheme } = useTheme();
  const isImpersonating = !!sessionStorage.getItem('superadmin_token');

  useEffect(() => {
    api.get('/subscription')
      .then(d => setSubStatus(d.status))
      .catch(() => {});
  }, []);

  return (
    <div className="shell">
      <Sidebar open={sidebarOpen} onClose={() => setSidebarOpen(false)} />

      <div className="shell__right">
        <ImpersonationBanner />
        {!isImpersonating && <SubscriptionBanner status={subStatus} />}
        <header className="shell__topbar">
          <button
            className="shell__hamburger"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <span /><span /><span />
          </button>
          <GlobalSearch />
          <button
            className="theme-toggle"
            onClick={toggleTheme}
            title={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            aria-label="Toggle theme"
          >
            {theme === 'light' ? '🌙' : '☀️'}
          </button>
        </header>
        <main className="shell__content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
