import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import ConfirmModal from '../common/ConfirmModal';
import './Sidebar.css';

const SERVER_ORIGIN = (() => {
  try { const u = new URL(process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1'); return `${u.protocol}//${u.host}`; }
  catch { return 'http://localhost:5000'; }
})();

const NAV_ALL = [
  { to: '/dashboard',              label: 'Dashboard',    icon: '◼', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/patients',     label: 'Patients',     icon: '👤', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/doctors',      label: 'Doctors',      icon: '🩺', roles: ['admin', 'staff'] },
  { to: '/dashboard/appointments', label: 'Appointments', icon: '📅', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/billing',      label: 'Billing',      icon: '💳', roles: ['admin', 'staff'] },
  { to: '/dashboard/staff',        label: 'Team',         icon: '👥', roles: ['admin'] },
  { to: '/dashboard/settings',     label: 'Settings',     icon: '⚙️', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/audit',        label: 'Audit Log',    icon: '📋', roles: ['admin'] },
  { to: '/dashboard/subscription', label: 'Subscription', icon: '⭐', roles: ['admin'] },
];

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();
  const [confirmLogout, setConfirmLogout] = useState(false);

  const nav = NAV_ALL.filter(item => item.roles.includes(user?.role));

  const handleLinkClick = () => {
    setConfirmLogout(false);
    if (onClose) onClose();
  };

  return (
    <>
      {/* Mobile overlay backdrop */}
      {open && <div className="sidebar-backdrop" onClick={onClose} />}

      <aside className={`sidebar ${open ? 'sidebar--open' : ''}`}>
        <div className="sidebar__logo">
          <span className="sidebar__logo-mark">C</span>
          <span className="sidebar__logo-text">ClinicOS</span>
          <button className="sidebar__close-btn" onClick={onClose} aria-label="Close menu">✕</button>
        </div>

        <nav className="sidebar__nav">
          {nav.map(({ to, label, icon }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/dashboard'}
              className={({ isActive }) =>
                `sidebar__link ${isActive ? 'sidebar__link--active' : ''}`
              }
              onClick={handleLinkClick}
            >
              <span className="sidebar__icon">{icon}</span>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__footer">
          <div className="sidebar__user">
            <div className="sidebar__avatar">
              {user?.avatar_url
                ? <img src={`${SERVER_ORIGIN}${user.avatar_url}`} alt={user.name} className="sidebar__avatar-img" />
                : user?.name?.[0]?.toUpperCase()
              }
            </div>
            <div className="sidebar__user-info">
              <p className="sidebar__user-name">{user?.name}</p>
              <p className="sidebar__user-role">{user?.role}</p>
            </div>
          </div>

          <button className="sidebar__logout" onClick={() => setConfirmLogout(true)} title="Logout">⏻</button>

          {confirmLogout && (
            <ConfirmModal
              title="Log out?"
              message="You'll be signed out of your account."
              confirmLabel="Log out"
              cancelLabel="Cancel"
              variant="danger"
              onConfirm={logout}
              onCancel={() => setConfirmLogout(false)}
            />
          )}
        </div>
      </aside>
    </>
  );
}
