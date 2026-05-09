import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth }  from '../../contexts/AuthContext';
import { useToast } from '../../contexts/ToastContext';
import { superApi } from '../../api/super';
import Button       from '../../components/common/Button';
import Input        from '../../components/common/Input';
import ConfirmModal from '../../components/common/ConfirmModal';
import './SuperAdminPage.css';

/* ── Add Clinic Modal ─────────────────────────────────────────── */
function AddClinicModal({ onClose, onSuccess }) {
  const toast = useToast();
  const [form, setForm] = useState({
    clinicName: '', adminName: '', adminEmail: '', adminPassword: '',
  });
  const [busy, setBusy] = useState(false);

  const set = f => e => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.adminPassword.length < 8) {
      toast.showToast('Password must be at least 8 characters', 'error');
      return;
    }
    setBusy(true);
    try {
      await superApi.createClinic(form);
      toast.showToast(`Clinic "${form.clinicName}" created successfully`, 'success');
      onSuccess();
      onClose();
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <h3>Add New Clinic</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <Input label="Clinic Name *"    value={form.clinicName}     onChange={set('clinicName')}     required autoFocus />
          <Input label="Admin Name *"     value={form.adminName}      onChange={set('adminName')}      required />
          <Input label="Admin Email *"    value={form.adminEmail}     onChange={set('adminEmail')}     type="email" required />
          <Input label="Admin Password *" value={form.adminPassword}  onChange={set('adminPassword')}  type="password" placeholder="Min. 8 characters" required />
          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Create Clinic</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ── Clinic Detail Expansion ──────────────────────────────────── */
function ClinicDetail({ clinicId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    superApi.getClinic(clinicId).then(d => setData(d)).catch(() => {});
  }, [clinicId]);

  if (!data) {
    return (
      <tr className="super-detail-row">
        <td colSpan={7} className="super-detail-loading">Loading clinic details…</td>
      </tr>
    );
  }

  return (
    <tr className="super-detail-row">
      <td colSpan={7}>
        <div className="super-detail-panel">
          <div className="super-detail-section">
            <h4>Users ({data.users.length})</h4>
            <div className="super-users-list">
              {data.users.length === 0
                ? <span className="super-empty-hint">No users yet</span>
                : data.users.map(u => (
                    <div key={u.id} className="super-user-chip">
                      <strong>{u.name}</strong>
                      <span>{u.email}</span>
                      <span className={`super-role-badge super-role-badge--${u.role}`}>{u.role}</span>
                    </div>
                  ))
              }
            </div>
          </div>
          <div className="super-detail-stats">
            <div className="super-mini-stat">
              <span>{data.stats.patients}</span>
              <label>Patients</label>
            </div>
            <div className="super-mini-stat">
              <span>{data.stats.appointments}</span>
              <label>Appointments</label>
            </div>
            <div className="super-mini-stat">
              <span>{data.stats.bills}</span>
              <label>Bills</label>
            </div>
          </div>
        </div>
      </td>
    </tr>
  );
}

/* ── Clinic Row ───────────────────────────────────────────────── */
function ClinicRow({ clinic, expanded, onExpand, onRevoke, onRestore, onDelete, onImpersonate }) {
  const subStatus = clinic.sub_status || 'none';
  const isActive  = subStatus === 'active';

  return (
    <>
      <tr
        className={`super-clinic-row ${expanded ? 'super-clinic-row--expanded' : ''}`}
        onClick={onExpand}
      >
        <td>
          <span className="super-clinic-name">{clinic.name}</span>
        </td>
        <td>
          <span className="super-plan-badge">{clinic.plan || 'none'}</span>
        </td>
        <td>
          <span className={`super-status-badge super-status-badge--${subStatus}`}>
            {subStatus}
          </span>
        </td>
        <td>{clinic.user_count || 0}</td>
        <td>{clinic.patient_count || 0}</td>
        <td className="super-date-cell">{new Date(clinic.created_at).toLocaleDateString()}</td>
        <td onClick={e => e.stopPropagation()}>
          <div className="super-actions">
            <Button size="sm" variant="ghost" onClick={() => onImpersonate(clinic)} title="Open this clinic's dashboard">
              ↗ Open
            </Button>
            {isActive
              ? <Button size="sm" variant="secondary" onClick={() => onRevoke(clinic)}>Revoke</Button>
              : <Button size="sm"                     onClick={() => onRestore(clinic)}>Restore</Button>
            }
            <Button size="sm" variant="danger" onClick={() => onDelete(clinic)}>Delete</Button>
          </div>
        </td>
      </tr>
      {expanded && <ClinicDetail clinicId={clinic.id} />}
    </>
  );
}

/* ── SuperAdmin Page ──────────────────────────────────────────── */
export default function SuperAdminPage() {
  const { user, logout, loginWithToken } = useAuth();
  const toast    = useToast();
  const navigate = useNavigate();

  const [clinics,    setClinics]    = useState([]);
  const [loading,    setLoading]    = useState(true);
  const [showModal,  setShowModal]  = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [confirm,    setConfirm]    = useState(null);

  const loadClinics = useCallback(async () => {
    try {
      setLoading(true);
      const { clinics } = await superApi.listClinics();
      setClinics(clinics);
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => { loadClinics(); }, [loadClinics]);

  const handleRevoke = (clinic) => {
    setConfirm({
      title:        'Revoke Subscription?',
      message:      `Revoke subscription for "${clinic.name}"? They will lose access to paid features.`,
      confirmLabel: 'Revoke',
      variant:      'danger',
      onConfirm:    async () => {
        setConfirm(null);
        try {
          await superApi.revokeSubscription(clinic.id);
          toast.showToast(`Subscription revoked for ${clinic.name}`, 'success');
          loadClinics();
        } catch (err) {
          toast.showToast(err.message, 'error');
        }
      },
    });
  };

  const handleRestore = async (clinic) => {
    try {
      await superApi.restoreSubscription(clinic.id);
      toast.showToast(`Subscription restored for ${clinic.name}`, 'success');
      loadClinics();
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  const handleDelete = (clinic) => {
    setConfirm({
      title:        'Delete Clinic?',
      message:      `Permanently delete "${clinic.name}" and ALL its data? This includes all patients, appointments, bills, and users. This CANNOT be undone.`,
      confirmLabel: 'Delete Forever',
      variant:      'danger',
      onConfirm:    async () => {
        setConfirm(null);
        try {
          await superApi.deleteClinic(clinic.id);
          toast.showToast(`${clinic.name} permanently deleted`, 'success');
          if (expandedId === clinic.id) setExpandedId(null);
          loadClinics();
        } catch (err) {
          toast.showToast(err.message, 'error');
        }
      },
    });
  };

  const toggleExpand = (id) => setExpandedId(prev => prev === id ? null : id);

  const handleImpersonate = async (clinic) => {
    try {
      const { token, user: clinicUser } = await superApi.impersonate(clinic.id);
      sessionStorage.setItem('superadmin_token',  localStorage.getItem('token'));
      sessionStorage.setItem('superadmin_clinic', clinic.name);
      loginWithToken(token, clinicUser);
      navigate('/dashboard');
    } catch (err) {
      toast.showToast(err.message || 'Could not open clinic dashboard', 'error');
    }
  };

  const totalUsers    = clinics.reduce((s, c) => s + Number(c.user_count    || 0), 0);
  const totalPatients = clinics.reduce((s, c) => s + Number(c.patient_count || 0), 0);
  const activeCount   = clinics.filter(c => c.sub_status === 'active').length;

  return (
    <div className="super-page">
      {/* Header */}
      <div className="super-header">
        <div className="super-header__brand">
          <div className="super-header__logo">C</div>
          <div>
            <h1>ClinicOS <span className="super-badge">SuperAdmin</span></h1>
            <p>{user?.name} &middot; {user?.email}</p>
          </div>
        </div>
        <div className="super-header__actions">
          <Button onClick={() => setShowModal(true)}>+ New Clinic</Button>
          <button className="super-logout" onClick={logout}>&#9211; Logout</button>
        </div>
      </div>

      {/* Stats */}
      <div className="super-stats-row">
        <div className="super-stat-card">
          <span className="super-stat-card__num">{clinics.length}</span>
          <span className="super-stat-card__label">Total Clinics</span>
        </div>
        <div className="super-stat-card super-stat-card--green">
          <span className="super-stat-card__num">{activeCount}</span>
          <span className="super-stat-card__label">Active Subscriptions</span>
        </div>
        <div className="super-stat-card">
          <span className="super-stat-card__num">{totalUsers}</span>
          <span className="super-stat-card__label">Total Users</span>
        </div>
        <div className="super-stat-card">
          <span className="super-stat-card__num">{totalPatients}</span>
          <span className="super-stat-card__label">Total Patients</span>
        </div>
      </div>

      {/* Clinics Table */}
      <div className="super-content">
        <div className="card">
          <div className="super-card-header">
            <h2>All Clinics</h2>
            <span className="super-hint">Click a row to expand details</span>
          </div>

          {loading && <div className="loading-state">Loading clinics…</div>}

          {!loading && clinics.length === 0 && (
            <div className="empty-state">
              <h3>No clinics yet</h3>
              <p>Create your first clinic to get started.</p>
            </div>
          )}

          {!loading && clinics.length > 0 && (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Clinic Name</th>
                    <th>Plan</th>
                    <th>Subscription</th>
                    <th>Users</th>
                    <th>Patients</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {clinics.map(clinic => (
                    <ClinicRow
                      key={clinic.id}
                      clinic={clinic}
                      expanded={expandedId === clinic.id}
                      onExpand={() => toggleExpand(clinic.id)}
                      onRevoke={handleRevoke}
                      onRestore={handleRestore}
                      onDelete={handleDelete}
                      onImpersonate={handleImpersonate}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {showModal && (
        <AddClinicModal onClose={() => setShowModal(false)} onSuccess={loadClinics} />
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          variant={confirm.variant}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
