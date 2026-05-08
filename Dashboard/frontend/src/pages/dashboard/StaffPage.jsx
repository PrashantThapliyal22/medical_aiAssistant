import { useState, useEffect } from 'react';
import { useAuth }       from '../../contexts/AuthContext';
import { useToast }      from '../../contexts/ToastContext';
import { settingsApi }   from '../../api/settings';
import Button            from '../../components/common/Button';
import Input             from '../../components/common/Input';
import StatusBadge       from '../../components/common/StatusBadge';
import ConfirmModal      from '../../components/common/ConfirmModal';
import { SkeletonTable } from '../../components/common/Skeleton';

const ROLE_OPTIONS = ['staff', 'doctor', 'admin'];

function UserFormModal({ initial, onClose, onSave }) {
  const isEdit = !!initial;
  const toast  = useToast();
  const [form, setForm] = useState({
    name:        initial?.name  || '',
    email:       initial?.email || '',
    role:        initial?.role  || 'staff',
    password:    '',
    confirmPass: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isEdit && form.password.length < 8) {
      toast.showToast('Password must be at least 8 characters', 'error'); return;
    }
    if (!isEdit && form.password !== form.confirmPass) {
      toast.showToast('Passwords do not match', 'error'); return;
    }
    if (isEdit && form.password && form.password.length < 8) {
      toast.showToast('New password must be at least 8 characters', 'error'); return;
    }
    if (isEdit && form.password && form.password !== form.confirmPass) {
      toast.showToast('Passwords do not match', 'error'); return;
    }
    setBusy(true);
    try {
      const payload = { name: form.name, email: form.email, role: form.role };
      if (!isEdit) payload.password = form.password;
      if (isEdit && form.password) payload.newPassword = form.password;
      await onSave(payload);
      toast.showToast(isEdit ? 'User updated' : `${form.name} added`, 'success');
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
          <h3>{isEdit ? 'Edit User' : 'Add Team Member'}</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <Input label="Full Name *"  value={form.name}  onChange={set('name')}  required autoFocus />
          <Input label="Email *"      value={form.email} onChange={set('email')} type="email" required />
          <div className="input-group">
            <label className="input-label">Role</label>
            <select className="input-field" value={form.role} onChange={set('role')}>
              {ROLE_OPTIONS.map(r => <option key={r} value={r}>{r.charAt(0).toUpperCase() + r.slice(1)}</option>)}
            </select>
          </div>
          <Input
            label={isEdit ? 'New Password (leave blank to keep current)' : 'Password *'}
            type="password"
            value={form.password}
            onChange={set('password')}
            required={!isEdit}
            placeholder="Min. 8 characters"
          />
          {(!isEdit || form.password) && (
            <Input
              label="Confirm Password *"
              type="password"
              value={form.confirmPass}
              onChange={set('confirmPass')}
              required={!isEdit || !!form.password}
            />
          )}
          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>{isEdit ? 'Save Changes' : 'Add Member'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function StaffPage() {
  const { user: me } = useAuth();
  const toast        = useToast();
  const isAdmin      = me?.role === 'admin';

  const [users,   setUsers]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);
  const [modal,   setModal]   = useState(null);  // null | 'add' | { user }
  const [confirm, setConfirm] = useState(null);

  useEffect(() => {
    settingsApi.getUsers()
      .then(({ users }) => setUsers(users))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const handleAdd = async (data) => {
    const { user } = await settingsApi.inviteUser(data);
    setUsers(prev => [...prev, user]);
  };

  const handleEdit = async (data) => {
    const { user } = await settingsApi.updateUser(modal.user.id, data);
    setUsers(prev => prev.map(u => u.id === user.id ? user : u));
  };

  const handleDelete = (u) => {
    setConfirm({
      title:        'Remove User?',
      message:      `Remove ${u.name} (${u.role}) from this clinic? They will no longer be able to log in.`,
      confirmLabel: 'Remove',
      onConfirm:    async () => {
        setConfirm(null);
        try {
          await settingsApi.deleteUser(u.id);
          setUsers(prev => prev.filter(x => x.id !== u.id));
          toast.showToast(`${u.name} removed`, 'success');
        } catch (err) {
          toast.showToast(err.message, 'error');
        }
      },
    });
  };

  const fmt = (d) => new Date(d).toLocaleDateString('en-IN');

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Team</h1>
          <p className="page-subtitle">{users.length} members</p>
        </div>
        {isAdmin && <Button onClick={() => setModal('add')}>+ Add Member</Button>}
      </div>

      <div className="card">
        {loading && <SkeletonTable rows={6} cols={5} />}
        {error   && <div className="auth-error">{error}</div>}
        {!loading && !error && (
          users.length === 0 ? (
            <div className="empty-state">
              <h3>No team members yet</h3>
              <p>Add staff, doctors, or admins to your clinic.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Joined</th>
                    {isAdmin && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.id}>
                      <td>
                        <strong>{u.name}</strong>
                        {u.id === me?.id && <span className="you-tag"> (you)</span>}
                      </td>
                      <td>{u.email}</td>
                      <td><StatusBadge value={u.role} /></td>
                      <td style={{ color: '#94a3b8', fontSize: '.875rem' }}>{fmt(u.created_at)}</td>
                      {isAdmin && (
                        <td>
                          <div style={{ display:'flex', gap:'.5rem' }}>
                            <Button variant="secondary" size="sm" onClick={() => setModal({ user: u })}>
                              Edit
                            </Button>
                            {u.id !== me?.id && (
                              <Button variant="danger" size="sm" onClick={() => handleDelete(u)}>
                                Remove
                              </Button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {modal === 'add' && (
        <UserFormModal onClose={() => setModal(null)} onSave={handleAdd} />
      )}

      {modal?.user && (
        <UserFormModal
          initial={modal.user}
          onClose={() => setModal(null)}
          onSave={handleEdit}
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
