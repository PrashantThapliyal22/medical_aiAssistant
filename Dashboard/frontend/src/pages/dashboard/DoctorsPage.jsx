import { useState }       from 'react';
import { useNavigate }   from 'react-router-dom';
import { useAuth }       from '../../contexts/AuthContext';
import { useToast }      from '../../contexts/ToastContext';
import { useDoctors }    from '../../hooks/useDoctors';
import Button            from '../../components/common/Button';
import ConfirmModal      from '../../components/common/ConfirmModal';
import Input            from '../../components/common/Input';
import StatusBadge      from '../../components/common/StatusBadge';
import './DoctorsPage.css';

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function DoctorModal({ onClose, onCreate }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name: '', specialization: '', phone: '', email: '',
    availableDays: ['Mon','Tue','Wed','Thu','Fri'],
  });
  const [createAccount, setCreateAccount] = useState(false);
  const [password,      setPassword]      = useState('');
  const [confirmPass,   setConfirmPass]   = useState('');
  const [busy, setBusy] = useState(false);

  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const toggleDay = (day) =>
    setForm(v => ({
      ...v,
      availableDays: v.availableDays.includes(day)
        ? v.availableDays.filter(d => d !== day)
        : [...v.availableDays, day],
    }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (createAccount) {
      if (!form.email) { toast.showToast('Email is required to create a login account', 'error'); return; }
      if (password.length < 8) { toast.showToast('Password must be at least 8 characters', 'error'); return; }
      if (password !== confirmPass) { toast.showToast('Passwords do not match', 'error'); return; }
    }
    setBusy(true);
    try {
      await onCreate({ ...form, createAccount, password: createAccount ? password : undefined });
      const msg = createAccount
        ? `Dr. ${form.name} added with login account (${form.email})`
        : `Dr. ${form.name} added`;
      toast.showToast(msg, 'success');
      onClose();
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal--wide" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <h3>Add Doctor</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <Input label="Full Name *"    value={form.name}           onChange={set('name')}           required autoFocus />
          <Input label="Specialization" value={form.specialization} onChange={set('specialization')} placeholder="e.g. Cardiologist" />

          <div className="doctor-modal-row">
            <Input label="Email"  value={form.email} onChange={set('email')} type="email" />
            <Input label="Phone"  value={form.phone} onChange={set('phone')} type="tel" />
          </div>

          <div>
            <p className="days-label">Available Days</p>
            <div className="days-grid">
              {DAYS.map(d => (
                <button
                  key={d} type="button"
                  className={`day-pill ${form.availableDays.includes(d) ? 'day-pill--on' : ''}`}
                  onClick={() => toggleDay(d)}
                >{d}</button>
              ))}
            </div>
          </div>

          {/* Login account toggle */}
          <div className="doctor-account-toggle">
            <label className="doctor-account-toggle__label">
              <input
                type="checkbox"
                checked={createAccount}
                onChange={e => setCreateAccount(e.target.checked)}
              />
              <span>Also create a login account for this doctor</span>
            </label>
            <p className="doctor-account-toggle__hint">
              Lets the doctor sign in to ClinicOS to view their appointments.
            </p>
          </div>

          {createAccount && (
            <div className="doctor-account-fields">
              <div className="doctor-modal-row">
                <Input
                  label="Password *"
                  type="password"
                  placeholder="Min. 8 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  required={createAccount}
                />
                <Input
                  label="Confirm Password *"
                  type="password"
                  placeholder="Re-enter password"
                  value={confirmPass}
                  onChange={e => setConfirmPass(e.target.value)}
                  required={createAccount}
                />
              </div>
              <div className="doctor-account-info">
                <span>🔑</span>
                <span>The doctor can log in at <strong>localhost:3000</strong> using their email and this password.</span>
              </div>
            </div>
          )}

          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>
              {createAccount ? 'Add Doctor + Create Account' : 'Add Doctor'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function EditDoctorModal({ doctor, onClose, onSave }) {
  const toast = useToast();
  const [form, setForm] = useState({
    name:           doctor.name           || '',
    specialization: doctor.specialization || '',
    phone:          doctor.phone          || '',
    email:          doctor.email          || '',
    availableDays:  doctor.available_days || ['Mon','Tue','Wed','Thu','Fri'],
    isActive:       doctor.is_active ?? true,
  });
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));
  const toggleDay = (day) =>
    setForm(v => ({
      ...v,
      availableDays: v.availableDays.includes(day)
        ? v.availableDays.filter(d => d !== day)
        : [...v.availableDays, day],
    }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave(doctor.id, form);
      toast.showToast('Doctor updated', 'success');
      onClose();
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal--wide" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <h3>Edit Doctor</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <Input label="Full Name *" value={form.name} onChange={set('name')} required autoFocus />
          <Input label="Specialization" value={form.specialization} onChange={set('specialization')} placeholder="e.g. Cardiologist" />
          <div className="doctor-modal-row">
            <Input label="Email" value={form.email} onChange={set('email')} type="email" />
            <Input label="Phone" value={form.phone} onChange={set('phone')} type="tel" />
          </div>
          <div>
            <p className="days-label">Available Days</p>
            <div className="days-grid">
              {DAYS.map(d => (
                <button key={d} type="button"
                  className={`day-pill ${form.availableDays.includes(d) ? 'day-pill--on' : ''}`}
                  onClick={() => toggleDay(d)}
                >{d}</button>
              ))}
            </div>
          </div>
          <div className="input-group">
            <label className="input-label">Status</label>
            <select className="input-field" value={form.isActive ? 'active' : 'inactive'}
              onChange={e => setForm(v => ({ ...v, isActive: e.target.value === 'active' }))}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Save Changes</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DoctorsPage() {
  const toast    = useToast();
  const navigate = useNavigate();
  const { doctors, loading, error, create, update, remove } = useDoctors();
  const [showModal, setShowModal] = useState(false);
  const [editing,   setEditing]   = useState(null);
  const [confirm,   setConfirm]   = useState(null);
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const handleRemove = (id, name) => {
    setConfirm({
      title:        'Delete Doctor?',
      message:      `Delete Dr. ${name} and all their schedule data? This cannot be undone.`,
      confirmLabel: 'Delete',
      onConfirm:    async () => {
        setConfirm(null);
        try {
          await remove(id);
          toast.showToast(`Dr. ${name} removed`, 'success');
        } catch (err) {
          toast.showToast(err.message, 'error');
        }
      },
    });
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Doctors</h1>
          <p className="page-subtitle">{doctors.length} registered</p>
        </div>
        {isAdmin && <Button onClick={() => setShowModal(true)}>+ Add Doctor</Button>}
      </div>

      <div className="card">
        {loading && <div className="loading-state">Loading doctors…</div>}
        {error   && <div className="auth-error">{error}</div>}
        {!loading && !error && (
          doctors.length === 0 ? (
            <div className="empty-state">
              <h3>No doctors yet</h3>
              <p>Add your first doctor to start booking appointments.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Specialization</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Available</th>
                    <th>Login</th>
                    <th>Status</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {doctors.map(d => (
                    <tr key={d.id}>
                      <td><strong>{d.name}</strong></td>
                      <td>{d.specialization || '—'}</td>
                      <td>{d.email || '—'}</td>
                      <td>{d.phone || '—'}</td>
                      <td>
                        <span style={{ fontSize: '.75rem', color: '#64748b' }}>
                          {(d.available_days || []).join(', ')}
                        </span>
                      </td>
                      <td>
                        {d.user_id
                          ? <span className="doctor-has-login">✓ Account</span>
                          : <span className="doctor-no-login">No login</span>
                        }
                      </td>
                      <td><StatusBadge value={d.is_active ? 'Active' : 'Inactive'} /></td>
                      <td>
                        <div style={{ display:'flex', gap:'.5rem' }}>
                          <Button
                            variant="secondary" size="sm"
                            onClick={() => navigate(`/dashboard/doctors/${d.id}/schedule`)}
                          >
                            Schedule
                          </Button>
                          {isAdmin && (
                            <Button
                              variant="secondary" size="sm"
                              onClick={() => setEditing(d)}
                            >
                              Edit
                            </Button>
                          )}
                          {isAdmin && (
                            <Button
                              variant="danger" size="sm"
                              onClick={() => handleRemove(d.id, d.name)}
                            >
                              Delete
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {showModal && (
        <DoctorModal onClose={() => setShowModal(false)} onCreate={create} />
      )}

      {editing && (
        <EditDoctorModal
          doctor={editing}
          onClose={() => setEditing(null)}
          onSave={update}
        />
      )}

      {confirm && (
        <ConfirmModal
          title={confirm.title}
          message={confirm.message}
          confirmLabel={confirm.confirmLabel}
          onConfirm={confirm.onConfirm}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
