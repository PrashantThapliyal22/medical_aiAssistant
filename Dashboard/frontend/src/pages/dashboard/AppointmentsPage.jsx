import { useState, useEffect }  from 'react';
import { Link }                  from 'react-router-dom';
import { useAppointments }       from '../../hooks/useAppointments';
import { useDoctors }            from '../../hooks/useDoctors';
import { useToast }              from '../../contexts/ToastContext';
import { scheduleApi }           from '../../api/schedule';
import { patientApi }            from '../../api/patients';
import Button                    from '../../components/common/Button';
import Input                     from '../../components/common/Input';
import StatusBadge               from '../../components/common/StatusBadge';
import Pagination                from '../../components/common/Pagination';
import { SkeletonTable }         from '../../components/common/Skeleton';

const STATUS_OPTIONS = ['scheduled','confirmed','completed','cancelled','no_show'];

/* ── Patient typeahead ────────────────────────────────────────── */
function PatientSearch({ selected, onSelect }) {
  const [query,     setQuery]     = useState('');
  const [results,   setResults]   = useState([]);
  const [open,      setOpen]      = useState(false);
  const [searching, setSearching] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) { setResults([]); setOpen(false); return; }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const { patients } = await patientApi.search(query.trim());
        setResults(patients);
        setOpen(true);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  if (selected) {
    return (
      <div className="input-group">
        <label className="input-label">Patient *</label>
        <div className="patient-chip">
          <strong className="patient-chip__name">{selected.name}</strong>
          {selected.phone && <span className="patient-chip__phone">{selected.phone}</span>}
          <button type="button" className="patient-chip__clear" onClick={() => onSelect(null)}>
            ✕ change
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="input-group patient-search">
      <label className="input-label">Patient *</label>
      <div className="patient-search__wrap">
        <input
          type="text"
          className="input-field"
          placeholder="Type name or phone to search…"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(false); }}
          autoComplete="off"
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onFocus={() => results.length > 0 && setOpen(true)}
        />
        {searching && <p className="patient-search__status">Searching…</p>}
        {!searching && open && results.length === 0 && (
          <p className="patient-search__status">No patients found.</p>
        )}
        {open && results.length > 0 && (
          <ul className="patient-search__list">
            {results.map(p => (
              <li
                key={p.id}
                className="patient-search__item"
                onMouseDown={e => { e.preventDefault(); onSelect(p); setQuery(''); setOpen(false); }}
              >
                <span className="patient-search__item-name">{p.name}</span>
                {p.phone && <span className="patient-search__item-phone">{p.phone}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function SlotPicker({ doctorId, date, onSelect, selectedSlot }) {
  const [slots,   setSlots]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [info,    setInfo]    = useState(null);

  useEffect(() => {
    if (!doctorId || !date) { setSlots([]); setInfo(null); return; }
    setLoading(true);
    scheduleApi.getSlots(doctorId, date)
      .then(res => {
        setSlots(res.slots);
        setInfo(res);
      })
      .catch(() => { setSlots([]); setInfo(null); })
      .finally(() => setLoading(false));
  }, [doctorId, date]);

  if (!doctorId || !date) return null;
  if (loading) return <p className="slot-hint">Loading available slots…</p>;
  if (info?.reason === 'not_working')
    return <p className="slot-hint slot-hint--warn">Doctor is not working on this day.</p>;
  if (slots.length === 0)
    return <p className="slot-hint slot-hint--warn">No available slots — all times are booked or blocked.</p>;

  return (
    <div className="slot-picker">
      <p className="slot-picker__label">
        Available slots ({info?.workingHours?.start}–{info?.workingHours?.end},&nbsp;
        {info?.slotDuration} min each)
      </p>
      <div className="slot-grid">
        {slots.map(t => (
          <button
            key={t}
            type="button"
            className={`slot-btn ${selectedSlot === t ? 'slot-btn--active' : ''}`}
            onClick={() => onSelect(t)}
          >
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

function AppointmentModal({ onClose, onCreate, doctors }) {
  const toast = useToast();
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [form, setForm] = useState({
    doctorId: '', date: '', selectedSlot: '',
    durationMins: 30, reason: '',
  });
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPatient) { toast.showToast('Please select a patient', 'error'); return; }
    if (!form.date) { toast.showToast('Date is required', 'error'); return; }

    const timeStr = form.selectedSlot || '09:00';
    const scheduledAt = `${form.date}T${timeStr}:00`;

    setBusy(true);
    try {
      await onCreate({
        patientId:    selectedPatient.id,
        doctorId:     form.doctorId,
        scheduledAt,
        durationMins: form.durationMins,
        reason:       form.reason,
      });
      toast.showToast('Appointment booked', 'success');
      onClose();
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleDoctorChange = (e) => {
    setForm(v => ({ ...v, doctorId: e.target.value, selectedSlot: '' }));
  };
  const handleDateChange = (e) => {
    setForm(v => ({ ...v, date: e.target.value, selectedSlot: '' }));
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal modal--wide" onClick={e => e.stopPropagation()}>
        <div className="modal__header">
          <h3>Book Appointment</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <PatientSearch selected={selectedPatient} onSelect={setSelectedPatient} />

          <div className="input-group">
            <label className="input-label">Doctor *</label>
            <select className="input-field" value={form.doctorId} onChange={handleDoctorChange} required>
              <option value="">Select doctor…</option>
              {doctors.map(d => (
                <option key={d.id} value={d.id}>{d.name} — {d.specialization || 'General'}</option>
              ))}
            </select>
          </div>

          <Input
            label="Date *"
            type="date"
            value={form.date}
            onChange={handleDateChange}
            required
          />

          {/* Slot picker — shown when doctor + date both selected */}
          <SlotPicker
            doctorId={form.doctorId}
            date={form.date}
            selectedSlot={form.selectedSlot}
            onSelect={time => setForm(v => ({ ...v, selectedSlot: time }))}
          />

          {/* Show selected time or fallback manual entry */}
          {form.selectedSlot ? (
            <div className="selected-slot-display">
              <span>Selected time:</span>
              <strong>{form.selectedSlot}</strong>
              <button type="button" className="clear-slot" onClick={() => setForm(v=>({...v, selectedSlot:''}))}>
                change
              </button>
            </div>
          ) : (
            <Input
              label={form.doctorId && form.date ? 'Or enter time manually' : 'Time *'}
              type="time"
              value={form.selectedSlot}
              onChange={e => setForm(v => ({ ...v, selectedSlot: e.target.value }))}
              required={!(form.doctorId && form.date)}
            />
          )}

          <Input
            label="Duration (minutes)"
            type="number"
            min={10} max={180} step={5}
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
  const [searchQ,    setSearchQ]    = useState('');
  const { appointments, loading, error, create, updateStatus } = useAppointments(
    dateFilter ? { date: dateFilter } : {}
  );
  const { doctors }  = useDoctors();
  const [showModal, setShowModal] = useState(false);
  const [page,      setPage]      = useState(1);
  const [pageSize,  setPageSize]  = useState(20);

  const q = searchQ.trim().toLowerCase();
  const visible = q
    ? appointments.filter(a =>
        a.patient_name?.toLowerCase().includes(q) ||
        a.patient_phone?.includes(searchQ.trim())
      )
    : appointments;

  useEffect(() => { setPage(1); }, [searchQ, dateFilter]);

  const paginated = visible.slice((page - 1) * pageSize, page * pageSize);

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
          <p className="page-subtitle">
            {q || dateFilter
              ? `${visible.length} of ${appointments.length} appointments`
              : `${appointments.length} appointments`}
          </p>
        </div>
        <div style={{ display:'flex', gap:'.75rem', alignItems:'center', flexWrap:'wrap' }}>
          <input
            type="text"
            className="input-field"
            style={{ padding:'.55rem .9rem', fontSize:'.875rem', minWidth:'180px' }}
            placeholder="Search patient name or phone…"
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
          />
          <input
            type="date"
            className="input-field"
            style={{ padding:'.55rem .9rem', fontSize:'.875rem' }}
            value={dateFilter}
            onChange={e => setDateFilter(e.target.value)}
          />
          {(dateFilter || searchQ) && (
            <Button variant="ghost" size="sm" onClick={() => { setDateFilter(''); setSearchQ(''); }}>Clear</Button>
          )}
          <Button onClick={() => setShowModal(true)}>+ Book</Button>
        </div>
      </div>

      <div className="card">
        {loading && <SkeletonTable rows={8} cols={7} />}
        {error   && <div className="auth-error">{error}</div>}
        {!loading && !error && (
          visible.length === 0 ? (
            <div className="empty-state">
              <h3>{searchQ ? 'No matches found' : dateFilter ? 'No appointments on this date' : 'No appointments yet'}</h3>
              <p>{searchQ ? 'Try a different name or phone number.' : 'Click "+ Book" to schedule one.'}</p>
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
                  {paginated.map(a => (
                    <tr key={a.id}>
                      <td style={{ whiteSpace:'nowrap' }}>{fmt(a.scheduled_at)}</td>
                      <td>
                        <Link
                          to={`/dashboard/patients/${a.patient_id}`}
                          style={{ color:'#4f46e5', textDecoration:'none', fontWeight:600 }}
                        >
                          {a.patient_name}
                        </Link>
                        {a.patient_phone && (
                          <span style={{ display:'block', fontSize:'.75rem', color:'#94a3b8' }}>
                            {a.patient_phone}
                          </span>
                        )}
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
              <Pagination
                total={visible.length}
                page={page}
                pageSize={pageSize}
                onPageChange={setPage}
                onPageSizeChange={setPageSize}
              />
            </div>
          )
        )}
      </div>

      {showModal && (
        <AppointmentModal
          onClose={() => setShowModal(false)}
          onCreate={create}
          doctors={doctors}
        />
      )}
    </div>
  );
}
