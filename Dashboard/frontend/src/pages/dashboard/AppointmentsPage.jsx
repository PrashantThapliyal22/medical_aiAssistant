import { useState }         from 'react';
import { Link }             from 'react-router-dom';
import { useAppointments }  from '../../hooks/useAppointments';
import { useDoctors }       from '../../hooks/useDoctors';
import { usePatients }      from '../../hooks/usePatients';
import { useToast }         from '../../contexts/ToastContext';
import Button               from '../../components/common/Button';
import Input                from '../../components/common/Input';
import StatusBadge          from '../../components/common/StatusBadge';

const STATUS_OPTIONS = ['scheduled','confirmed','completed','cancelled','no_show'];

function AppointmentModal({ onClose, onCreate, doctors, patients }) {
  const toast = useToast();
  const [form, setForm] = useState({
    patientId: '', doctorId: '', scheduledAt: '', durationMins: 30, reason: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreate(form);
      toast.showToast('Appointment booked', 'success');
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
          <h3>Book Appointment</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">Patient *</label>
            <select className="input-field" value={form.patientId} onChange={set('patientId')} required>
              <option value="">Select patient…</option>
              {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>

          <div className="input-group">
            <label className="input-label">Doctor *</label>
            <select className="input-field" value={form.doctorId} onChange={set('doctorId')} required>
              <option value="">Select doctor…</option>
              {doctors.map(d => (
                <option key={d.id} value={d.id}>{d.name} — {d.specialization || 'General'}</option>
              ))}
            </select>
          </div>

          <Input
            label="Date & Time *"
            type="datetime-local"
            value={form.scheduledAt}
            onChange={set('scheduledAt')}
            required
          />
          <Input
            label="Duration (minutes)"
            type="number"
            min={15} max={180} step={15}
            value={form.durationMins}
            onChange={set('durationMins')}
          />
          <Input
            label="Reason"
            placeholder="Brief reason for visit"
            value={form.reason}
            onChange={set('reason')}
          />

          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Book</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function AppointmentsPage() {
  const toast = useToast();
  const [dateFilter, setDateFilter] = useState('');
  const { appointments, loading, error, create, updateStatus } = useAppointments(
    dateFilter ? { date: dateFilter } : {}
  );
  const { doctors }  = useDoctors();
  const { patients } = usePatients();
  const [showModal, setShowModal] = useState(false);

  const fmt = (iso) => new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });

  const handleStatusChange = async (id, status) => {
    try {
      await updateStatus(id, status);
      toast.showToast(`Status updated to ${status.replace('_', ' ')}`, 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Appointments</h1>
          <p className="page-subtitle">{appointments.length} appointments</p>
        </div>
        <div style={{ display:'flex', gap:'.75rem', alignItems:'center' }}>
          <input
            type="date"
            className="input-field"
            style={{ padding:'.55rem .9rem', fontSize:'.875rem' }}
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
          />
          {dateFilter && (
            <Button variant="ghost" size="sm" onClick={() => setDateFilter('')}>Clear</Button>
          )}
          <Button onClick={() => setShowModal(true)}>+ Book</Button>
        </div>
      </div>

      <div className="card">
        {loading && <div className="loading-state">Loading appointments…</div>}
        {error   && <div className="auth-error">{error}</div>}
        {!loading && !error && (
          appointments.length === 0 ? (
            <div className="empty-state">
              <h3>No appointments{dateFilter ? ' on this date' : ' yet'}</h3>
              <p>Click "+ Book" to schedule one.</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date & Time</th>
                    <th>Patient</th>
                    <th>Doctor</th>
                    <th>Duration</th>
                    <th>Reason</th>
                    <th>Status</th>
                    <th>Update</th>
                  </tr>
                </thead>
                <tbody>
                  {appointments.map(a => (
                    <tr key={a.id}>
                      <td style={{ whiteSpace:'nowrap' }}>{fmt(a.scheduled_at)}</td>
                      <td>
                        <Link
                          to={`/dashboard/patients/${a.patient_id}`}
                          style={{ color:'#4f46e5', textDecoration:'none', fontWeight:600 }}
                        >
                          {a.patient_name}
                        </Link>
                      </td>
                      <td>{a.doctor_name}</td>
                      <td>{a.duration_mins} min</td>
                      <td>{a.reason || '—'}</td>
                      <td><StatusBadge value={a.status} /></td>
                      <td>
                        <select
                          className="input-field"
                          style={{ padding:'.3rem .6rem', fontSize:'.78rem' }}
                          value={a.status}
                          onChange={e => handleStatusChange(a.id, e.target.value)}
                        >
                          {STATUS_OPTIONS.map(s => (
                            <option key={s} value={s}>{s.replace('_',' ')}</option>
                          ))}
                        </select>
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
        <AppointmentModal
          onClose={() => setShowModal(false)}
          onCreate={create}
          doctors={doctors}
          patients={patients}
        />
      )}
    </div>
  );
}
