import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { usePatients }  from '../../hooks/usePatients';
import { useToast }     from '../../contexts/ToastContext';
import { useAuth }      from '../../contexts/AuthContext';
import Button           from '../../components/common/Button';
import Input            from '../../components/common/Input';
import Pagination       from '../../components/common/Pagination';
import ConfirmModal     from '../../components/common/ConfirmModal';
import { SkeletonTable } from '../../components/common/Skeleton';
import './PatientsPage.css';

function PatientFormModal({ onClose, onSubmit, initial = null }) {
  const toast = useToast();
  const isEdit = !!initial;
  const [form, setForm] = useState(
    initial
      ? {
          name:        initial.name        || '',
          email:       initial.email       || '',
          phone:       initial.phone       || '',
          dateOfBirth: initial.date_of_birth
            ? initial.date_of_birth.split('T')[0]
            : '',
        }
      : { name: '', email: '', phone: '', dateOfBirth: '' }
  );
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onSubmit(form);
      toast.showToast(isEdit ? 'Patient updated' : `Patient "${form.name}" added`, 'success');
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
          <h3>{isEdit ? 'Edit Patient' : 'Add New Patient'}</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <Input label="Full Name *"   value={form.name}        onChange={set('name')}        required autoFocus />
          <Input label="Email"         value={form.email}       onChange={set('email')}       type="email" />
          <Input label="Phone"         value={form.phone}       onChange={set('phone')}       type="tel" />
          <Input label="Date of Birth" value={form.dateOfBirth} onChange={set('dateOfBirth')} type="date" />
          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>{isEdit ? 'Save Changes' : 'Add Patient'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PatientsPage() {
  const { patients, loading, error, create, update, remove } = usePatients();
  const { user } = useAuth();
  const isAdmin  = user?.role === 'admin';

  const [showAdd,   setShowAdd]   = useState(false);
  const [editing,   setEditing]   = useState(null);   // patient object
  const [deleting,  setDeleting]  = useState(null);   // patient object
  const [search,    setSearch]    = useState('');
  const [page,      setPage]      = useState(1);
  const [pageSize,  setPageSize]  = useState(20);

  const filtered = patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase()) ||
    p.phone?.includes(search)
  );

  useEffect(() => { setPage(1); }, [search]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const handleCreate = (form) => create(form);
  const handleUpdate = (form) => update(editing.id, form);
  const handleDelete = async () => {
    await remove(deleting.id);
    setDeleting(null);
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="page-subtitle">
            {search
              ? `${filtered.length} of ${patients.length} patients`
              : `${patients.length} registered patients`}
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)}>+ Add Patient</Button>
      </div>

      <div className="card">
        <div className="patients-toolbar">
          <Input
            placeholder="Search by name, email or phone…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="patients-search"
          />
        </div>

        {loading && <SkeletonTable rows={8} cols={5} />}
        {error   && <div className="auth-error" style={{ margin: '1rem 0' }}>{error}</div>}

        {!loading && !error && (
          filtered.length === 0 ? (
            <div className="empty-state">
              <h3>{search ? 'No results found' : 'No patients yet'}</h3>
              <p>{search ? 'Try a different search term.' : 'Click "+ Add Patient" to get started.'}</p>
            </div>
          ) : (
            <div className="table-wrap" style={{ marginTop: '1rem' }}>
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Phone</th>
                    <th>Date of Birth</th>
                    <th>Registered</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map(p => (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/dashboard/patients/${p.id}`} className="patients-name-link">
                          {p.name}
                        </Link>
                      </td>
                      <td>{p.email || '—'}</td>
                      <td>{p.phone || '—'}</td>
                      <td>{p.date_of_birth ? new Date(p.date_of_birth).toLocaleDateString('en-IN') : '—'}</td>
                      <td>{new Date(p.created_at).toLocaleDateString('en-IN')}</td>
                      <td>
                        <div className="patients-row-actions">
                          <button className="row-action-btn" onClick={() => setEditing(p)}>Edit</button>
                          {isAdmin && (
                            <button className="row-action-btn row-action-btn--danger" onClick={() => setDeleting(p)}>
                              Delete
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                total={filtered.length}
                page={page}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )
        )}
      </div>

      {showAdd && (
        <PatientFormModal onClose={() => setShowAdd(false)} onSubmit={handleCreate} />
      )}

      {editing && (
        <PatientFormModal
          initial={editing}
          onClose={() => setEditing(null)}
          onSubmit={handleUpdate}
        />
      )}

      {deleting && (
        <ConfirmModal
          title="Delete Patient"
          message={`Delete "${deleting.name}"? This will also remove all their appointments, bills, and documents.`}
          confirmLabel="Delete"
          variant="danger"
          onConfirm={handleDelete}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}
