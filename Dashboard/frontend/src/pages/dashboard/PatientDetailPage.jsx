import { useState, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { usePatientDetail } from '../../hooks/usePatientDetail';
import { useToast }         from '../../contexts/ToastContext';
import StatusBadge          from '../../components/common/StatusBadge';
import Button               from '../../components/common/Button';
import './PatientDetailPage.css';

const BASE_URL = process.env.REACT_APP_API_URL?.replace('/api/v1', '') || 'http://localhost:5000';

function age(dob) {
  if (!dob) return null;
  const diff = Date.now() - new Date(dob).getTime();
  return Math.floor(diff / (365.25 * 24 * 3600 * 1000));
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function fmtDateTime(d) {
  return new Date(d).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function fmt(n) {
  return Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 });
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

function AppointmentsTab({ appointments }) {
  if (!appointments.length) {
    return <div className="empty-state"><h3>No appointments</h3><p>No appointments booked for this patient yet.</p></div>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Date & Time</th>
            <th>Doctor</th>
            <th>Reason</th>
            <th>Duration</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {appointments.map(a => (
            <tr key={a.id}>
              <td>{fmtDateTime(a.scheduled_at)}</td>
              <td>Dr. {a.doctor_name}<br /><span className="pd-sub">{a.specialization}</span></td>
              <td>{a.reason || '—'}</td>
              <td>{a.duration_mins} min</td>
              <td><StatusBadge value={a.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function BillsTab({ bills }) {
  if (!bills.length) {
    return <div className="empty-state"><h3>No bills</h3><p>No invoices raised for this patient yet.</p></div>;
  }
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Bill #</th>
            <th>Date</th>
            <th>Subtotal</th>
            <th>Total (incl. tax)</th>
            <th>Due Date</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {bills.map(b => (
            <tr key={b.id}>
              <td><strong>{b.bill_number}</strong></td>
              <td>{fmtDate(b.created_at)}</td>
              <td>₹{fmt(b.subtotal)}</td>
              <td>₹{fmt(b.total)}</td>
              <td>{b.due_date ? fmtDate(b.due_date) : '—'}</td>
              <td><StatusBadge value={b.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function DocumentsTab({ documents, onUpload, onDelete }) {
  const fileRef  = useRef(null);
  const [label,  setLabel]  = useState('');
  const [busy,   setBusy]   = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await onUpload(file, label || file.name);
      setLabel('');
      fileRef.current.value = '';
    } finally {
      setBusy(false);
    }
  };

  const ICON = { 'application/pdf': '📄', 'image/jpeg': '🖼', 'image/png': '🖼', 'image/webp': '🖼' };

  return (
    <div>
      <div className="pd-doc-upload card">
        <p className="pd-doc-upload__label">Upload Document</p>
        <div className="pd-doc-upload__row">
          <input
            type="text"
            className="pd-doc-upload__name"
            placeholder="Label (optional)"
            value={label}
            onChange={e => setLabel(e.target.value)}
          />
          <Button
            variant="secondary"
            size="sm"
            loading={busy}
            onClick={() => fileRef.current?.click()}
          >
            Choose File
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
            style={{ display: 'none' }}
            onChange={handleUpload}
          />
        </div>
        <p className="pd-doc-upload__hint">PDF, JPG, PNG, DOCX — max 10 MB</p>
      </div>

      {!documents.length ? (
        <div className="empty-state" style={{ marginTop: '1rem' }}>
          <h3>No documents</h3>
          <p>Upload lab reports, prescriptions, or other files for this patient.</p>
        </div>
      ) : (
        <div className="pd-docs">
          {documents.map(d => (
            <div key={d.id} className="pd-doc-card">
              <span className="pd-doc-card__icon">{ICON[d.mime_type] || '📎'}</span>
              <div className="pd-doc-card__info">
                <p className="pd-doc-card__name">{d.label}</p>
                <p className="pd-doc-card__meta">
                  {(d.size_bytes / 1024).toFixed(1)} KB · {fmtDate(d.created_at)}
                </p>
              </div>
              <div className="pd-doc-card__actions">
                <a
                  href={`${BASE_URL}${d.url}`}
                  target="_blank"
                  rel="noreferrer"
                  className="pd-doc-action"
                >
                  View
                </a>
                <button
                  className="pd-doc-action pd-doc-action--del"
                  onClick={() => onDelete(d.id)}
                >
                  Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Page ────────────────────────────────────────────────────────────────

const TABS = ['Appointments', 'Bills', 'Documents'];

export default function PatientDetailPage() {
  const { id }    = useParams();
  const toast     = useToast();
  const [tab, setTab] = useState('Appointments');

  const {
    patient, appointments, bills, documents,
    loading, error,
    uploadDocument, deleteDocument,
  } = usePatientDetail(id);

  const handleUpload = async (file, label) => {
    try {
      await uploadDocument(file, label);
      toast.showToast('Document uploaded', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  const handleDelete = async (docId) => {
    try {
      await deleteDocument(docId);
      toast.showToast('Document deleted', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  if (loading) return <div className="loading-state">Loading patient…</div>;
  if (error)   return <div className="auth-error" style={{ margin: '2rem 0' }}>{error}</div>;
  if (!patient) return null;

  const patientAge = age(patient.date_of_birth);
  const totalBilled = bills.reduce((s, b) => s + Number(b.total), 0);
  const pendingBills = bills.filter(b => ['sent', 'overdue'].includes(b.status)).length;
  const completedAppts = appointments.filter(a => a.status === 'completed').length;

  return (
    <div className="pd">
      {/* Breadcrumb */}
      <div className="pd-breadcrumb">
        <Link to="/dashboard/patients">Patients</Link>
        <span className="pd-breadcrumb__sep">›</span>
        <span>{patient.name}</span>
      </div>

      {/* Header card */}
      <div className="card pd-header">
        <div className="pd-header__avatar">{patient.name[0].toUpperCase()}</div>
        <div className="pd-header__info">
          <h1 className="pd-header__name">{patient.name}</h1>
          <div className="pd-header__meta">
            {patientAge && <span>{patientAge} yrs</span>}
            {patient.phone && <span>📞 {patient.phone}</span>}
            {patient.email && <span>✉ {patient.email}</span>}
            {patient.date_of_birth && (
              <span>DOB: {fmtDate(patient.date_of_birth)}</span>
            )}
            <span>Registered: {fmtDate(patient.created_at)}</span>
          </div>
        </div>
      </div>

      {/* KPI row */}
      <div className="pd-stats">
        <div className="pd-stat-card">
          <p className="pd-stat-card__val">{appointments.length}</p>
          <p className="pd-stat-card__label">Total Visits</p>
        </div>
        <div className="pd-stat-card">
          <p className="pd-stat-card__val">{completedAppts}</p>
          <p className="pd-stat-card__label">Completed</p>
        </div>
        <div className="pd-stat-card">
          <p className="pd-stat-card__val">{bills.length}</p>
          <p className="pd-stat-card__label">Invoices</p>
        </div>
        <div className="pd-stat-card pd-stat-card--warn">
          <p className="pd-stat-card__val">{pendingBills}</p>
          <p className="pd-stat-card__label">Pending Bills</p>
        </div>
        <div className="pd-stat-card pd-stat-card--primary">
          <p className="pd-stat-card__val">₹{fmt(totalBilled)}</p>
          <p className="pd-stat-card__label">Total Billed</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="pd-tabs">
          {TABS.map(t => (
            <button
              key={t}
              className={`pd-tab ${tab === t ? 'pd-tab--active' : ''}`}
              onClick={() => setTab(t)}
            >
              {t}
              {t === 'Appointments' && appointments.length > 0 && (
                <span className="pd-tab__badge">{appointments.length}</span>
              )}
              {t === 'Bills' && bills.length > 0 && (
                <span className="pd-tab__badge">{bills.length}</span>
              )}
              {t === 'Documents' && documents.length > 0 && (
                <span className="pd-tab__badge">{documents.length}</span>
              )}
            </button>
          ))}
        </div>

        <div className="pd-tab-body">
          {tab === 'Appointments' && <AppointmentsTab appointments={appointments} />}
          {tab === 'Bills'        && <BillsTab bills={bills} />}
          {tab === 'Documents'    && (
            <DocumentsTab
              documents={documents}
              onUpload={handleUpload}
              onDelete={handleDelete}
            />
          )}
        </div>
      </div>
    </div>
  );
}
