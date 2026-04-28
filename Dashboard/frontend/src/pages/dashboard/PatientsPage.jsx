import { useState } from 'react';
import { Link } from 'react-router-dom';
import { usePatients }  from '../../hooks/usePatients';
import { useToast }     from '../../contexts/ToastContext';
import Button from '../../components/common/Button';
import Input  from '../../components/common/Input';
import './PatientsPage.css';

function AddPatientModal({ onClose, onCreate }) {
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', phone: '', dateOfBirth: '' });
  const [busy, setBusy] = useState(false);

  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreate(form);
      toast.showToast(`Patient "${form.name}" added`, 'success');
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
          <h3>Add New Patient</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <Input label="Full Name *" value={form.name}        onChange={set('name')}        required autoFocus />
          <Input label="Email"       value={form.email}       onChange={set('email')}       type="email" />
          <Input label="Phone"       value={form.phone}       onChange={set('phone')}       type="tel" />
          <Input label="Date of Birth" value={form.dateOfBirth} onChange={set('dateOfBirth')} type="date" />
          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Add Patient</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function PatientsPage() {
  const { patients, loading, error, create } = usePatients();
  const [showModal, setShowModal] = useState(false);
  const [search,    setSearch]   = useState('');

  const filtered = patients.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.email?.toLowerCase().includes(search.toLowerCase()) ||
    p.phone?.includes(search)
  );

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="page-subtitle">{patients.length} registered patients</p>
        </div>
        <Button onClick={() => setShowModal(true)}>+ Add Patient</Button>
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

        {loading && <div className="loading-state">Loading patients…</div>}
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
                  </tr>
                </thead>
                <tbody>
                  {filtered.map(p => (
                    <tr key={p.id}>
                      <td>
                        <Link
                          to={`/dashboard/patients/${p.id}`}
                          className="patients-name-link"
                        >
                          {p.name}
                        </Link>
                      </td>
                      <td>{p.email || '—'}</td>
                      <td>{p.phone || '—'}</td>
                      <td>{p.date_of_birth ? new Date(p.date_of_birth).toLocaleDateString('en-IN') : '—'}</td>
                      <td>{new Date(p.created_at).toLocaleDateString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {showModal && (
        <AddPatientModal
          onClose={() => setShowModal(false)}
          onCreate={create}
        />
      )}
    </div>
  );
}
