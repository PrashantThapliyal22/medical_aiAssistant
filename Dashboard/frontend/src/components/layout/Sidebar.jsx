import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import './Sidebar.css';

const NAV_ALL = [
  { to: '/dashboard',              label: 'Dashboard',    icon: '◼', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/patients',     label: 'Patients',     icon: '👤', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/doctors',      label: 'Doctors',      icon: '🩺', roles: ['admin', 'staff'] },
  { to: '/dashboard/appointments', label: 'Appointments', icon: '📅', roles: ['admin', 'doctor', 'staff'] },
  { to: '/dashboard/billing',      label: 'Billing',      icon: '💳', roles: ['admin', 'staff'] },
  { to: '/dashboard/staff',        label: 'Team',         icon: '👥', roles: ['admin'] },
  { to: '/dashboard/settings',     label: 'Settings',     icon: '⚙️', roles: ['admin'] },
  { to: '/dashboard/audit',        label: 'Audit Log',    icon: '📋', roles: ['admin'] },
  { to: '/dashboard/subscription', label: 'Subscription', icon: '⭐', roles: ['admin'] },
];

export default function Sidebar({ open, onClose }) {
  const { user, logout } = useAuth();

  const nav = NAV_ALL.filter(item => item.roles.includes(user?.role));

  const handleLinkClick = () => {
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
            <div className="sidebar__avatar">{user?.name?.[0]?.toUpperCase()}</div>
            <div className="sidebar__user-info">
              <p className="sidebar__user-name">{user?.name}</p>
              <p className="sidebar__user-role">{user?.role}</p>
            </div>
          </div>
          <button className="sidebar__logout" onClick={logout} title="Logout">⏻</button>
        </div>
      </aside>
    </>
  );
}
