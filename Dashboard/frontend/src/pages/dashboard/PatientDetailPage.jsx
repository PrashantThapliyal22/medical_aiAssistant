import { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import { usePatientDetail } from '../../hooks/usePatientDetail';
import { useDoctors }       from '../../hooks/useDoctors';
import { useToast }         from '../../contexts/ToastContext';
import { useAuth }          from '../../contexts/AuthContext';
import { appointmentApi }    from '../../api/appointments';
import { billingApi }        from '../../api/billing';
import { scheduleApi }       from '../../api/schedule';
import { prescriptionApi }   from '../../api/prescriptions';
import StatusBadge          from '../../components/common/StatusBadge';
import Button               from '../../components/common/Button';
import Input                from '../../components/common/Input';
import { SkeletonTable } from '../../components/common/Skeleton';
import './PatientDetailPage.css';
import './BillingPage.css';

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
function fmt(n) { return Number(n).toLocaleString('en-IN', { minimumFractionDigits: 2 }); }

// ── Slot picker (shared with AppointmentsPage) ────────────────────────────────
function SlotPicker({ doctorId, date, onSelect, selectedSlot }) {
  const [slots,   setSlots]   = useState([]);
  const [loading, setLoading] = useState(false);
  const [info,    setInfo]    = useState(null);

  useEffect(() => {
    if (!doctorId || !date) { setSlots([]); setInfo(null); return; }
    setLoading(true);
    scheduleApi.getSlots(doctorId, date)
      .then(res => { setSlots(res.slots); setInfo(res); })
      .catch(() => { setSlots([]); setInfo(null); })
      .finally(() => setLoading(false));
  }, [doctorId, date]);

  if (!doctorId || !date) return null;
  if (loading) return <p className="slot-hint">Loading available slots…</p>;
  if (info?.reason === 'not_working')
    return <p className="slot-hint slot-hint--warn">Doctor is not working on this day.</p>;
  if (slots.length === 0 && info)
    return <p className="slot-hint slot-hint--warn">No available slots — all times are booked or blocked.</p>;

  return (
    <div className="slot-picker">
      <p className="slot-picker__label">
        Available slots ({info?.workingHours?.start}–{info?.workingHours?.end},&nbsp;
        {info?.slotDuration} min each)
      </p>
      <div className="slot-grid">
        {slots.map(t => (
          <button key={t} type="button"
            className={`slot-btn ${selectedSlot === t ? 'slot-btn--active' : ''}`}
            onClick={() => onSelect(t)}>
            {t}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Line item row (shared with BillingPage) ───────────────────────────────────
function LineItemRow({ item, onChange, onRemove }) {
  const amount = (+(item.quantity || 0) * +(item.unitPrice || 0)).toFixed(2);
  return (
    <div className="line-item">
      <input className="input-field line-item__desc" placeholder="Description"
        value={item.description} onChange={e => onChange('description', e.target.value)} required />
      <input className="input-field line-item__qty" type="number" min="1" placeholder="Qty"
        value={item.quantity} onChange={e => onChange('quantity', e.target.value)} />
      <input className="input-field line-item__price" type="number" min="0" placeholder="Unit Price (₹)"
        value={item.unitPrice} onChange={e => onChange('unitPrice', e.target.value)} />
      <span className="line-item__amount">₹{amount}</span>
      <button type="button" className="line-item__remove" onClick={onRemove}>✕</button>
    </div>
  );
}

// ── Book Appointment Modal (patient pre-filled) ───────────────────────────────
function BookAppointmentModal({ patient, doctors, onClose, onCreated }) {
  const toast = useToast();
  const [form, setForm] = useState({
    doctorId: '', date: '', selectedSlot: '', durationMins: 30, reason: '',
  });
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const scheduledAt = `${form.date}T${form.selectedSlot || '09:00'}:00`;
    setBusy(true);
    try {
      await appointmentApi.create({
        patientId:    patient.id,
        doctorId:     form.doctorId,
        scheduledAt,
        durationMins: form.durationMins,
        reason:       form.reason,
      });
      toast.showToast('Appointment booked', 'success');
      onCreated();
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
          <h3>Book Appointment</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <div className="input-group">
            <label className="input-label">Patient</label>
            <div className="patient-chip">
              <strong className="patient-chip__name">{patient.name}</strong>
              {patient.phone && <span className="patient-chip__phone">{patient.phone}</span>}
            </div>
          </div>

          <div className="input-group">
            <label className="input-label">Doctor *</label>
            <select className="input-field" value={form.doctorId} required
              onChange={e => setForm(v => ({ ...v, doctorId: e.target.value, selectedSlot: '' }))}>
              <option value="">Select doctor…</option>
              {doctors.map(d => (
                <option key={d.id} value={d.id}>{d.name} — {d.specialization || 'General'}</option>
              ))}
            </select>
          </div>

          <Input label="Date *" type="date" value={form.date} required
            onChange={e => setForm(v => ({ ...v, date: e.target.value, selectedSlot: '' }))} />

          <SlotPicker doctorId={form.doctorId} date={form.date}
            selectedSlot={form.selectedSlot}
            onSelect={time => setForm(v => ({ ...v, selectedSlot: time }))} />

          {form.selectedSlot ? (
            <div className="selected-slot-display">
              <span>Selected time:</span>
              <strong>{form.selectedSlot}</strong>
              <button type="button" className="clear-slot"
                onClick={() => setForm(v => ({ ...v, selectedSlot: '' }))}>change</button>
            </div>
          ) : (
            <Input
              label={form.doctorId && form.date ? 'Or enter time manually' : 'Time *'}
              type="time" value={form.selectedSlot}
              onChange={e => setForm(v => ({ ...v, selectedSlot: e.target.value }))}
              required={!(form.doctorId && form.date)}
            />
          )}

          <Input label="Duration (minutes)" type="number" min={10} max={180} step={5}
            value={form.durationMins}
            onChange={e => setForm(v => ({ ...v, durationMins: e.target.value }))} />
          <Input label="Reason" placeholder="Brief reason for visit" value={form.reason}
            onChange={e => setForm(v => ({ ...v, reason: e.target.value }))} />

          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Book</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Create Bill Modal (patient pre-filled) ────────────────────────────────────
function CreateBillModal({ patient, onClose, onCreated }) {
  const toast = useToast();
  const [taxPercent, setTax]   = useState(18);
  const [dueDate,    setDueDate] = useState('');
  const [items,      setItems]  = useState([{ description: '', quantity: 1, unitPrice: '' }]);
  const [busy,       setBusy]   = useState(false);

  const setItem = (i, field, val) =>
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [field]: val } : it));

  const subtotal = items.reduce((s, i) => s + (+(i.quantity) * +(i.unitPrice || 0)), 0);
  const total    = +(subtotal * (1 + taxPercent / 100)).toFixed(2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await billingApi.create({ patientId: patient.id, items, taxPercent: +taxPercent, dueDate });
      toast.showToast('Bill created', 'success');
      onCreated();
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
          <h3>Create Bill</h3>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>
        <form className="modal__body" onSubmit={handleSubmit}>
          <div className="bill-form-row">
            <div className="input-group" style={{ flex: 2 }}>
              <label className="input-label">Patient</label>
              <div className="patient-chip">
                <strong className="patient-chip__name">{patient.name}</strong>
                {patient.phone && <span className="patient-chip__phone">{patient.phone}</span>}
              </div>
            </div>
            <Input label="Due Date" type="date" value={dueDate}
              onChange={e => setDueDate(e.target.value)} style={{ flex: 1 }} />
            <Input label="GST %" type="number" min={0} max={100} value={taxPercent}
              onChange={e => setTax(e.target.value)} style={{ flex: 1 }} />
          </div>

          <div>
            <p className="input-label" style={{ marginBottom: '.5rem' }}>Line Items</p>
            {items.map((item, i) => (
              <LineItemRow key={i} item={item}
                onChange={(f, v) => setItem(i, f, v)}
                onRemove={() => setItems(prev => prev.filter((_, idx) => idx !== i))} />
            ))}
            <Button type="button" variant="ghost" size="sm" style={{ marginTop: '.5rem' }}
              onClick={() => setItems(p => [...p, { description: '', quantity: 1, unitPrice: '' }])}>
              + Add Item
            </Button>
          </div>

          <div className="bill-totals">
            <div className="bill-total-row">
              <span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="bill-total-row">
              <span>GST ({taxPercent}%)</span>
              <span>₹{(subtotal * taxPercent / 100).toFixed(2)}</span>
            </div>
            <div className="bill-total-row bill-total-row--grand">
              <span>Total</span><span>₹{total}</span>
            </div>
          </div>

          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Create Bill</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Visit History Tab ─────────────────────────────────────────────────────────
function VisitHistoryTab({ appointments, onNotesSaved }) {
  const toast   = useToast();
  const { user } = useAuth();
  const canEdit = ['admin', 'doctor', 'staff'].includes(user?.role);

  const [editingId, setEditingId] = useState(null);
  const [draftNote, setDraftNote] = useState('');
  const [saving,    setSaving]    = useState(false);

  const sorted = [...appointments].sort(
    (a, b) => new Date(b.scheduled_at) - new Date(a.scheduled_at)
  );

  const startEdit = (appt) => {
    setEditingId(appt.id);
    setDraftNote(appt.notes || '');
  };

  const saveNote = async (apptId) => {
    setSaving(true);
    try {
      await appointmentApi.updateNotes(apptId, draftNote);
      toast.showToast('Note saved', 'success');
      onNotesSaved(apptId, draftNote);
      setEditingId(null);
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  if (!sorted.length) {
    return <div className="empty-state"><h3>No visits yet</h3><p>Appointments will appear here after booking.</p></div>;
  }

  return (
    <div className="visit-timeline">
      {sorted.map(a => (
        <div key={a.id} className="visit-item">
          <div className="visit-item__dot" />
          <div className="visit-item__card">
            <div className="visit-item__header">
              <span className="visit-item__date">{fmtDateTime(a.scheduled_at)}</span>
              <StatusBadge value={a.status} />
            </div>
            <div className="visit-item__doctor">
              Dr. {a.doctor_name}
              {a.specialization && <span className="pd-sub"> · {a.specialization}</span>}
            </div>
            {a.reason && <p className="visit-item__reason">{a.reason}</p>}

            {/* Notes */}
            {editingId === a.id ? (
              <div className="visit-item__notes-edit">
                <textarea
                  className="visit-notes-input"
                  rows={3}
                  placeholder="Clinical notes, diagnosis, follow-up instructions…"
                  value={draftNote}
                  onChange={e => setDraftNote(e.target.value)}
                  autoFocus
                />
                <div className="visit-notes-actions">
                  <Button size="sm" loading={saving} onClick={() => saveNote(a.id)}>Save</Button>
                  <Button size="sm" variant="secondary" onClick={() => setEditingId(null)}>Cancel</Button>
                </div>
              </div>
            ) : (
              <div className="visit-item__notes">
                {a.notes
                  ? <p className="visit-notes-text">{a.notes}</p>
                  : canEdit && <span className="visit-notes-empty">No notes</span>
                }
                {canEdit && (
                  <button className="visit-notes-edit-btn" onClick={() => startEdit(a)}>
                    {a.notes ? 'Edit note' : '+ Add note'}
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

// ── Appointments Tab (table view) ─────────────────────────────────────────────
function AppointmentsTab({ appointments }) {
  if (!appointments.length)
    return <div className="empty-state"><h3>No appointments</h3><p>No appointments booked for this patient yet.</p></div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Date & Time</th><th>Doctor</th><th>Reason</th><th>Duration</th><th>Status</th></tr>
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

// ── Prescriptions Tab ─────────────────────────────────────────────────────────
function PrescriptionsTab({ patientId, doctors, canWrite }) {
  const toast = useToast();
  const [rxs,     setRxs]     = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  useEffect(() => {
    prescriptionApi.list(patientId)
      .then(({ prescriptions }) => setRxs(prescriptions))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [patientId]);

  const handleDelete = async (id) => {
    try {
      await prescriptionApi.delete(id);
      setRxs(prev => prev.filter(r => r.id !== id));
      toast.showToast('Prescription deleted', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  const handleCreated = (rx) => {
    setRxs(prev => [rx, ...prev]);
    setShowForm(false);
  };

  if (loading) return <div className="loading-state" style={{ minHeight: 80 }}>Loading…</div>;

  return (
    <div>
      {canWrite && !showForm && (
        <div style={{ marginBottom: '1rem' }}>
          <Button size="sm" onClick={() => setShowForm(true)}>+ Write Prescription</Button>
        </div>
      )}

      {showForm && (
        <PrescriptionForm
          patientId={patientId}
          doctors={doctors}
          onCreated={handleCreated}
          onCancel={() => setShowForm(false)}
        />
      )}

      {rxs.length === 0 && !showForm ? (
        <div className="empty-state">
          <h3>No prescriptions</h3>
          <p>No prescriptions written for this patient yet.</p>
        </div>
      ) : (
        <div className="rx-list">
          {rxs.map(rx => (
            <div key={rx.id} className="rx-card card">
              <div className="rx-card__header">
                <div>
                  <span className="rx-card__doctor">Dr. {rx.doctor_name}</span>
                  {rx.specialization && <span className="pd-sub"> · {rx.specialization}</span>}
                  <span className="pd-sub"> · {fmtDate(rx.created_at)}</span>
                  {rx.valid_until && (
                    <span className="pd-sub"> · Valid until {fmtDate(rx.valid_until)}</span>
                  )}
                </div>
                {canWrite && (
                  <button className="row-action-btn row-action-btn--danger"
                    onClick={() => handleDelete(rx.id)}>Delete</button>
                )}
              </div>
              {rx.diagnosis && <p className="rx-card__diagnosis"><strong>Diagnosis:</strong> {rx.diagnosis}</p>}
              {rx.notes     && <p className="rx-card__notes">{rx.notes}</p>}
              {rx.items.length > 0 && (
                <table className="rx-table">
                  <thead>
                    <tr><th>Drug</th><th>Dosage</th><th>Frequency</th><th>Duration</th><th>Instructions</th></tr>
                  </thead>
                  <tbody>
                    {rx.items.map(it => (
                      <tr key={it.id}>
                        <td><strong>{it.drug_name}</strong></td>
                        <td>{it.dosage     || '—'}</td>
                        <td>{it.frequency  || '—'}</td>
                        <td>{it.duration   || '—'}</td>
                        <td>{it.instructions || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PrescriptionForm({ patientId, doctors, onCreated, onCancel }) {
  const toast = useToast();
  const [doctorId,    setDoctorId]   = useState('');
  const [diagnosis,   setDiagnosis]  = useState('');
  const [notes,       setNotes]      = useState('');
  const [validUntil,  setValidUntil] = useState('');
  const [items,       setItems]      = useState([
    { drugName: '', dosage: '', frequency: '', duration: '', instructions: '' },
  ]);
  const [busy, setBusy] = useState(false);

  const setItem = (i, f, v) =>
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [f]: v } : it));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!doctorId) { toast.showToast('Please select a doctor', 'error'); return; }
    setBusy(true);
    try {
      const { prescription } = await prescriptionApi.create({
        patientId, doctorId, diagnosis, notes, validUntil: validUntil || undefined, items,
      });
      toast.showToast('Prescription saved', 'success');
      onCreated(prescription);
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rx-form card">
      <h4 className="rx-form__title">New Prescription</h4>
      <form onSubmit={handleSubmit}>
        <div className="input-group">
          <label className="input-label">Doctor *</label>
          <select className="input-field" value={doctorId}
            onChange={e => setDoctorId(e.target.value)} required>
            <option value="">Select doctor…</option>
            {doctors.map(d => (
              <option key={d.id} value={d.id}>{d.name} — {d.specialization || 'General'}</option>
            ))}
          </select>
        </div>

        <div className="input-group">
          <label className="input-label">Diagnosis</label>
          <textarea className="input-field" rows={2} value={diagnosis}
            onChange={e => setDiagnosis(e.target.value)}
            placeholder="Primary diagnosis / presenting complaint…" />
        </div>

        <div className="rx-form__row">
          <Input label="Valid Until" type="date" value={validUntil}
            onChange={e => setValidUntil(e.target.value)} />
        </div>

        <p className="input-label" style={{ marginBottom: '.5rem' }}>Medications</p>
        {items.map((it, i) => (
          <div key={i} className="rx-item-row">
            <input className="input-field rx-item__drug" placeholder="Drug name *"
              value={it.drugName} onChange={e => setItem(i, 'drugName', e.target.value)} required />
            <input className="input-field rx-item__small" placeholder="Dosage"
              value={it.dosage} onChange={e => setItem(i, 'dosage', e.target.value)} />
            <input className="input-field rx-item__small" placeholder="Frequency"
              value={it.frequency} onChange={e => setItem(i, 'frequency', e.target.value)} />
            <input className="input-field rx-item__small" placeholder="Duration"
              value={it.duration} onChange={e => setItem(i, 'duration', e.target.value)} />
            <button type="button" className="line-item__remove"
              onClick={() => setItems(prev => prev.filter((_, idx) => idx !== i))}>✕</button>
          </div>
        ))}
        <Button type="button" variant="ghost" size="sm" style={{ marginTop: '.4rem' }}
          onClick={() => setItems(p => [...p, { drugName:'', dosage:'', frequency:'', duration:'', instructions:'' }])}>
          + Add Drug
        </Button>

        <div className="input-group" style={{ marginTop: '.75rem' }}>
          <label className="input-label">Additional Notes</label>
          <textarea className="input-field" rows={2} value={notes}
            onChange={e => setNotes(e.target.value)} placeholder="Follow-up instructions, diet, etc." />
        </div>

        <div className="modal__actions" style={{ marginTop: '1rem' }}>
          <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
          <Button type="submit" loading={busy}>Save Prescription</Button>
        </div>
      </form>
    </div>
  );
}

// ── Bills Tab ─────────────────────────────────────────────────────────────────
function BillsTab({ bills }) {
  if (!bills.length)
    return <div className="empty-state"><h3>No bills</h3><p>No invoices raised for this patient yet.</p></div>;
  return (
    <div className="table-wrap">
      <table>
        <thead>
          <tr><th>Bill #</th><th>Date</th><th>Subtotal</th><th>Total (incl. tax)</th><th>Due Date</th><th>Status</th></tr>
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

// ── Documents Tab ─────────────────────────────────────────────────────────────
function DocumentsTab({ documents, onUpload, onDelete }) {
  const fileRef = useRef(null);
  const [label, setLabel] = useState('');
  const [busy,  setBusy]  = useState(false);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      await onUpload(file, label || file.name);
      setLabel('');
      fileRef.current.value = '';
    } finally { setBusy(false); }
  };

  const ICON = { 'application/pdf': '📄', 'image/jpeg': '🖼', 'image/png': '🖼', 'image/webp': '🖼' };

  return (
    <div>
      <div className="pd-doc-upload card">
        <p className="pd-doc-upload__label">Upload Document</p>
        <div className="pd-doc-upload__row">
          <input type="text" className="pd-doc-upload__name" placeholder="Label (optional)"
            value={label} onChange={e => setLabel(e.target.value)} />
          <Button variant="secondary" size="sm" loading={busy} onClick={() => fileRef.current?.click()}>
            Choose File
          </Button>
          <input ref={fileRef} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx"
            style={{ display: 'none' }} onChange={handleUpload} />
        </div>
        <p className="pd-doc-upload__hint">PDF, JPG, PNG, DOCX — max 10 MB</p>
      </div>
      {!documents.length ? (
        <div className="empty-state" style={{ marginTop: '1rem' }}>
          <h3>No documents</h3><p>Upload lab reports, prescriptions, or other files.</p>
        </div>
      ) : (
        <div className="pd-docs">
          {documents.map(d => (
            <div key={d.id} className="pd-doc-card">
              <span className="pd-doc-card__icon">{ICON[d.mime_type] || '📎'}</span>
              <div className="pd-doc-card__info">
                <p className="pd-doc-card__name">{d.label}</p>
                <p className="pd-doc-card__meta">{(d.size_bytes / 1024).toFixed(1)} KB · {fmtDate(d.created_at)}</p>
              </div>
              <div className="pd-doc-card__actions">
                <a href={`${BASE_URL}${d.url}`} target="_blank" rel="noreferrer" className="pd-doc-action">View</a>
                <button className="pd-doc-action pd-doc-action--del" onClick={() => onDelete(d.id)}>Delete</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function PatientDetailPage() {
  const { id }    = useParams();
  const toast     = useToast();
  const { user }  = useAuth();
  const isDoctor  = user?.role === 'doctor';
  const [tab, setTab] = useState('Visit History');
  const [showApptModal, setShowApptModal] = useState(false);
  const [showBillModal, setShowBillModal] = useState(false);

  const {
    patient, appointments, bills, documents,
    loading, error,
    refetch,
    uploadDocument, deleteDocument,
  } = usePatientDetail(id);

  const { doctors } = useDoctors();

  const [appts, setAppts] = useState(null);
  const liveAppts = appts ?? appointments;

  const handleNotesSaved = (apptId, notes) => {
    setAppts(prev =>
      (prev ?? appointments).map(a => a.id === apptId ? { ...a, notes } : a)
    );
  };

  const handleUpload = async (file, label) => {
    try { await uploadDocument(file, label); toast.showToast('Document uploaded', 'success'); }
    catch (err) { toast.showToast(err.message, 'error'); }
  };

  const handleDelete = async (docId) => {
    try { await deleteDocument(docId); toast.showToast('Document deleted', 'success'); }
    catch (err) { toast.showToast(err.message, 'error'); }
  };

  if (loading) return (
    <div className="pd">
      <SkeletonTable rows={1} cols={1} />
      <SkeletonTable rows={6} cols={5} />
    </div>
  );
  if (error)   return <div className="auth-error" style={{ margin: '2rem 0' }}>{error}</div>;
  if (!patient) return null;

  const patientAge       = age(patient.date_of_birth);
  const totalBilled      = bills.reduce((s, b) => s + Number(b.total), 0);
  const pendingBills     = bills.filter(b => ['sent', 'overdue'].includes(b.status)).length;
  const completedAppts   = liveAppts.filter(a => a.status === 'completed').length;

  const canWriteRx = ['admin', 'doctor'].includes(user?.role);
  const TABS = ['Visit History', 'Appointments', 'Prescriptions', ...(isDoctor ? [] : ['Bills']), 'Documents'];

  return (
    <div className="pd">
      <div className="pd-breadcrumb">
        <Link to="/dashboard/patients">Patients</Link>
        <span className="pd-breadcrumb__sep">›</span>
        <span>{patient.name}</span>
      </div>

      <div className="card pd-header">
        <div className="pd-header__avatar">{patient.name[0].toUpperCase()}</div>
        <div className="pd-header__info">
          <h1 className="pd-header__name">{patient.name}</h1>
          <div className="pd-header__meta">
            {patientAge && <span>{patientAge} yrs</span>}
            {patient.phone && <span>📞 {patient.phone}</span>}
            {patient.email && <span>✉ {patient.email}</span>}
            {patient.date_of_birth && <span>DOB: {fmtDate(patient.date_of_birth)}</span>}
            <span>Registered: {fmtDate(patient.created_at)}</span>
          </div>
        </div>
        <div className="pd-header__actions">
          <Button size="sm" onClick={() => setShowApptModal(true)}>+ Book Appointment</Button>
          {!isDoctor && (
            <Button size="sm" variant="secondary" onClick={() => setShowBillModal(true)}>+ Create Bill</Button>
          )}
        </div>
      </div>

      <div className="pd-stats">
        <div className="pd-stat-card">
          <p className="pd-stat-card__val">{liveAppts.length}</p>
          <p className="pd-stat-card__label">Total Visits</p>
        </div>
        <div className="pd-stat-card">
          <p className="pd-stat-card__val">{completedAppts}</p>
          <p className="pd-stat-card__label">Completed</p>
        </div>
        {!isDoctor && (
          <>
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
          </>
        )}
      </div>

      <div className="card" style={{ marginTop: '1.5rem' }}>
        <div className="pd-tabs">
          {TABS.map(t => (
            <button key={t} className={`pd-tab ${tab === t ? 'pd-tab--active' : ''}`} onClick={() => setTab(t)}>
              {t}
              {t === 'Visit History'  && liveAppts.length > 0 && <span className="pd-tab__badge">{liveAppts.length}</span>}
              {t === 'Appointments'   && liveAppts.length > 0 && <span className="pd-tab__badge">{liveAppts.length}</span>}
              {t === 'Bills'          && bills.length > 0     && <span className="pd-tab__badge">{bills.length}</span>}
              {t === 'Documents'      && documents.length > 0 && <span className="pd-tab__badge">{documents.length}</span>}
            </button>
          ))}
        </div>
        <div className="pd-tab-body">
          {tab === 'Visit History'   && <VisitHistoryTab appointments={liveAppts} onNotesSaved={handleNotesSaved} />}
          {tab === 'Appointments'    && <AppointmentsTab appointments={liveAppts} />}
          {tab === 'Prescriptions'   && <PrescriptionsTab patientId={id} doctors={doctors} canWrite={canWriteRx} />}
          {tab === 'Bills'           && <BillsTab bills={bills} />}
          {tab === 'Documents'       && <DocumentsTab documents={documents} onUpload={handleUpload} onDelete={handleDelete} />}
        </div>
      </div>

      {showApptModal && (
        <BookAppointmentModal
          patient={patient}
          doctors={doctors}
          onClose={() => setShowApptModal(false)}
          onCreated={refetch}
        />
      )}

      {showBillModal && !isDoctor && (
        <CreateBillModal
          patient={patient}
          onClose={() => setShowBillModal(false)}
          onCreated={refetch}
        />
      )}
    </div>
  );
}
