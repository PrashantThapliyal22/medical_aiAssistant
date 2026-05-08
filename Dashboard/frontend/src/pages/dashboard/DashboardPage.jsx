import { useState, useEffect } from 'react';
import { Link }                from 'react-router-dom';
import { useAuth }             from '../../contexts/AuthContext';
import { useToast }            from '../../contexts/ToastContext';
import { useAnalytics }        from '../../hooks/useAnalytics';
import { appointmentApi }      from '../../api/appointments';
import { prescriptionApi }     from '../../api/prescriptions';
import { billingApi }          from '../../api/billing';
import Button                  from '../../components/common/Button';
import Input                   from '../../components/common/Input';
import StatusBadge             from '../../components/common/StatusBadge';
import OnboardingBanner        from '../../components/common/OnboardingBanner';
import { SkeletonCard }        from '../../components/common/Skeleton';
import './DashboardPage.css';
import './BillingPage.css';

function StatCard({ label, value, icon, color, sub }) {
  return (
    <div className="stat-card card">
      <div className="stat-card__icon" style={{ background: color + '18', color }}>{icon}</div>
      <div>
        <p className="stat-card__value">{value}</p>
        <p className="stat-card__label">{label}</p>
        {sub && <p className="stat-card__sub">{sub}</p>}
      </div>
    </div>
  );
}

function MiniBar({ data }) {
  if (!data?.length) return <p className="chart-empty">No revenue data yet.</p>;
  const max = Math.max(...data.map(d => d.revenue), 1);
  return (
    <div className="mini-bar">
      {data.map((d, i) => (
        <div key={i} className="mini-bar__col">
          <span className="mini-bar__val">
            {d.revenue >= 1000 ? '₹' + (d.revenue / 1000).toFixed(1) + 'k' : '₹' + d.revenue}
          </span>
          <div className="mini-bar__track">
            <div className="mini-bar__fill" style={{ height: `${Math.round((d.revenue / max) * 100)}%` }} />
          </div>
          <span className="mini-bar__label">{d.month}</span>
        </div>
      ))}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

// shared label style — avoids the uppercase input-label class
const LBL = { fontSize: '.8rem', fontWeight: 600, color: '#475569', marginBottom: '.3rem', display: 'block' };

// ── Add Prescription modal ────────────────────────────────────────────────────
function AddRxModal({ appt, doctorId, onClose, onSaved }) {
  const toast = useToast();
  const [diagnosis,  setDiagnosis]  = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [notes,      setNotes]      = useState('');
  const [items, setItems] = useState([{ drugName:'', dosage:'', frequency:'', duration:'' }]);
  const [busy,  setBusy]  = useState(false);

  const setItem = (i, f, v) =>
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [f]: v } : it));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await prescriptionApi.create({
        patientId:     appt.patient_id,
        doctorId,
        appointmentId: appt.id,
        diagnosis,
        validUntil:    validUntil || null,
        notes,
        items: items.filter(it => it.drugName.trim()),
      });
      toast.showToast('Prescription saved', 'success');
      onSaved();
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
          <div>
            <h3 style={{ margin:0 }}>New Prescription</h3>
            <p style={{ margin:0, fontSize:'.8rem', color:'#64748b', marginTop:'.15rem' }}>
              {appt.patient_name} · {appt.reason || 'Visit'}
            </p>
          </div>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>

        <form className="modal__body" onSubmit={handleSubmit}>
          <div className="input-group">
            <label style={LBL}>Diagnosis</label>
            <textarea className="input-field" rows={2} value={diagnosis}
              onChange={e => setDiagnosis(e.target.value)}
              placeholder="e.g. Hypertension, Type 2 Diabetes…" />
          </div>

          <div>
            <label style={LBL}>Medications</label>
            {items.map((it, i) => (
              <div key={i} className="rx-drug-card">
                <div className="rx-drug-card__row">
                  <input className="input-field" placeholder="Drug name *" value={it.drugName}
                    onChange={e => setItem(i, 'drugName', e.target.value)} required />
                  <input className="input-field" placeholder="Dosage (e.g. 5mg)" value={it.dosage}
                    onChange={e => setItem(i, 'dosage', e.target.value)} />
                </div>
                <div className="rx-drug-card__row">
                  <input className="input-field" placeholder="Frequency (e.g. Once daily)" value={it.frequency}
                    onChange={e => setItem(i, 'frequency', e.target.value)} />
                  <input className="input-field" placeholder="Duration (e.g. 30 days)" value={it.duration}
                    onChange={e => setItem(i, 'duration', e.target.value)} />
                </div>
                {items.length > 1 && (
                  <button type="button" className="rx-remove-btn rx-remove-btn--card"
                    onClick={() => setItems(p => p.filter((_, idx) => idx !== i))}>✕ Remove</button>
                )}
              </div>
            ))}
            <button type="button" className="rx-add-btn"
              onClick={() => setItems(p => [...p, { drugName:'', dosage:'', frequency:'', duration:'' }])}>
              + Add drug
            </button>
          </div>

          <div style={{ display:'flex', gap:'1rem' }}>
            <div className="input-group" style={{ flex:'0 0 170px' }}>
              <label style={LBL}>Valid Until</label>
              <input className="input-field" type="date" value={validUntil}
                onChange={e => setValidUntil(e.target.value)} />
            </div>
            <div className="input-group" style={{ flex:1 }}>
              <label style={LBL}>Notes</label>
              <textarea className="input-field" rows={2} value={notes}
                onChange={e => setNotes(e.target.value)} placeholder="Additional instructions…" />
            </div>
          </div>

          <div className="modal__actions">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={busy}>Save Prescription</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Add Bill modal ────────────────────────────────────────────────────────────
function AddBillModal({ appt, onClose, onSaved }) {
  const toast = useToast();
  const [items,      setItems]  = useState([{ description:'', quantity:1, unitPrice:'' }]);
  const [taxPercent, setTax]    = useState(18);
  const [dueDate,    setDueDate] = useState('');
  const [busy,       setBusy]   = useState(false);

  const setItem = (i, f, v) =>
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [f]: v } : it));

  const subtotal = items.reduce((s, it) => s + (+(it.quantity) * +(it.unitPrice || 0)), 0);
  const taxAmt   = +(subtotal * taxPercent / 100).toFixed(2);
  const total    = +(subtotal + taxAmt).toFixed(2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await billingApi.create({ patientId: appt.patient_id, items, taxPercent: +taxPercent, dueDate });
      toast.showToast('Bill created', 'success');
      onSaved();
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
          <div>
            <h3 style={{ margin:0 }}>New Bill</h3>
            <p style={{ margin:0, fontSize:'.8rem', color:'#64748b', marginTop:'.15rem' }}>{appt.patient_name} · {appt.reason || 'Visit'}</p>
          </div>
          <button className="modal__close" onClick={onClose}>✕</button>
        </div>

        <form className="modal__body" onSubmit={handleSubmit}>
          <div style={{ display:'flex', gap:'1rem' }}>
            <div className="input-group" style={{ flex:1 }}>
              <label style={LBL}>Due Date</label>
              <input className="input-field" type="date" value={dueDate}
                onChange={e => setDueDate(e.target.value)} />
            </div>
            <div className="input-group" style={{ flex:'0 0 110px' }}>
              <label style={LBL}>GST %</label>
              <input className="input-field" type="number" min={0} max={100} value={taxPercent}
                onChange={e => setTax(e.target.value)} />
            </div>
          </div>

          <div>
            <label style={LBL}>Line Items</label>
            <div className="bill-item-header">
              <span>Description</span><span>Qty</span><span>Price (₹)</span><span></span>
            </div>
            {items.map((it, i) => (
              <div key={i} className="bill-item-row">
                <input className="input-field" placeholder="e.g. Consultation fee" required
                  value={it.description} onChange={e => setItem(i, 'description', e.target.value)} />
                <input className="input-field" type="number" min="1" value={it.quantity}
                  onChange={e => setItem(i, 'quantity', e.target.value)} />
                <input className="input-field" type="number" min="0" placeholder="0.00"
                  value={it.unitPrice} onChange={e => setItem(i, 'unitPrice', e.target.value)} />
                <button type="button" className="rx-remove-btn"
                  onClick={() => setItems(p => p.filter((_, idx) => idx !== i))}>✕</button>
              </div>
            ))}
            <button type="button" className="rx-add-btn"
              onClick={() => setItems(p => [...p, { description:'', quantity:1, unitPrice:'' }])}>
              + Add item
            </button>
          </div>

          {/* Totals */}
          <div className="bill-summary">
            <div className="bill-summary__row"><span>Subtotal</span><span>₹{subtotal.toFixed(2)}</span></div>
            <div className="bill-summary__row"><span>GST ({taxPercent}%)</span><span>₹{taxAmt.toFixed(2)}</span></div>
            <div className="bill-summary__row bill-summary__row--total"><span>Total</span><span>₹{total.toFixed(2)}</span></div>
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

// ── Doctor's own daily schedule ───────────────────────────────────────────────
function DoctorDashboard({ user }) {
  const toast = useToast();
  const [appts,    setAppts]    = useState([]);
  const [doctorId, setDoctorId] = useState(null);
  const [loading,  setLoading]  = useState(true);
  const [date,     setDate]     = useState(new Date().toISOString().split('T')[0]);
  const [rxAppt,   setRxAppt]   = useState(null);
  const [billAppt, setBillAppt] = useState(null);

  const load = () => {
    setLoading(true);
    appointmentApi.getMyAppointments(date)
      .then(({ appointments, doctorId: did }) => {
        setAppts(appointments);
        if (did) setDoctorId(did);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [date]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleStatusChange = async (id, status) => {
    try {
      await appointmentApi.updateStatus(id, status);
      setAppts(prev => prev.map(a => a.id === id ? { ...a, status } : a));
      toast.showToast(`Marked as ${status}`, 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  const now      = new Date();
  const upcoming = appts.filter(a => new Date(a.scheduled_at) > now && !['cancelled','no_show','completed'].includes(a.status));
  const done     = appts.filter(a => a.status === 'completed');
  const next     = upcoming[0];

  const canAct = (a) => !['cancelled', 'no_show', 'completed'].includes(a.status);

  return (
    <div>
      <OnboardingBanner />
      <div className="page-header">
        <div>
          <h1 className="page-title">Good {greeting()}, Dr. {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's your schedule for today.</p>
        </div>
        <input
          type="date"
          className="input-field"
          style={{ padding: '.5rem .9rem', fontSize: '.875rem' }}
          value={date}
          onChange={e => setDate(e.target.value)}
        />
      </div>

      <div className="stats-grid">
        <StatCard label="Total Today"  icon="📅" color="#4f46e5" value={loading ? '—' : appts.length} />
        <StatCard label="Completed"    icon="✅" color="#10b981" value={loading ? '—' : done.length} />
        <StatCard label="Remaining"    icon="⏳" color="#f59e0b" value={loading ? '—' : upcoming.length} />
        {next && (
          <StatCard label="Next Patient" icon="👤" color="#0ea5e9"
            value={next.patient_name} sub={fmtTime(next.scheduled_at)} />
        )}
      </div>

      <div className="card">
        <h2 className="card-title">
          {new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </h2>
        {loading && <SkeletonCard lines={5} />}
        {!loading && appts.length === 0 && (
          <p className="chart-empty">No appointments scheduled for this day.</p>
        )}
        {!loading && appts.length > 0 && (
          <div className="doctor-schedule-list">
            {appts.map(a => (
              <div key={a.id} className={`doctor-schedule-item doctor-schedule-item--${a.status}`}>
                <div className="doctor-schedule-item__time">{fmtTime(a.scheduled_at)}</div>

                <div className="doctor-schedule-item__info">
                  <Link to={`/dashboard/patients/${a.patient_id}`} className="doctor-schedule-item__name">
                    {a.patient_name}
                  </Link>
                  {a.patient_phone && <span className="pd-sub">{a.patient_phone}</span>}
                  {a.reason && <span className="pd-sub"> · {a.reason}</span>}
                </div>

                <div className="doctor-schedule-item__right">
                  <StatusBadge value={a.status} />
                  <span className="pd-sub">{a.duration_mins} min</span>
                </div>

                <div className="doctor-schedule-item__actions">
                  {canAct(a) && (
                    <>
                      <button className="ds-action-btn ds-action-btn--done"
                        title="Mark complete"
                        onClick={() => handleStatusChange(a.id, 'completed')}>
                        ✓
                      </button>
                      <button className="ds-action-btn ds-action-btn--noshow"
                        title="Mark no-show"
                        onClick={() => handleStatusChange(a.id, 'no_show')}>
                        ✗
                      </button>
                    </>
                  )}
                  <button className="ds-action-btn ds-action-btn--rx"
                    title="Add prescription"
                    onClick={() => setRxAppt(a)}>
                    Rx
                  </button>
                  <button className="ds-action-btn ds-action-btn--bill"
                    title="Add bill"
                    onClick={() => setBillAppt(a)}>
                    ₹
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {rxAppt && (
        <AddRxModal
          appt={rxAppt}
          doctorId={doctorId}
          onClose={() => setRxAppt(null)}
          onSaved={load}
        />
      )}
      {billAppt && (
        <AddBillModal
          appt={billAppt}
          onClose={() => setBillAppt(null)}
          onSaved={load}
        />
      )}
    </div>
  );
}

// ── Admin / Staff dashboard ───────────────────────────────────────────────────
function AdminDashboard({ user, role }) {
  const { data, loading } = useAnalytics();
  const o   = data?.overview;
  const fmt = (n) => n === undefined ? '—' : Number(n).toLocaleString('en-IN');
  const showRevenue = role === 'admin';

  return (
    <div>
      <OnboardingBanner />
      <div className="page-header">
        <div>
          <h1 className="page-title">Good {greeting()}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's what's happening at your clinic today.</p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard label="Total Patients"       icon="👤" color="#4f46e5"
          value={loading ? '—' : fmt(o?.totalPatients)} />
        <StatCard label="Today's Appointments" icon="📅" color="#0ea5e9"
          value={loading ? '—' : fmt(o?.todayAppointments)} />
        {showRevenue && (
          <StatCard label="Revenue This Month" icon="💰" color="#10b981"
            value={loading ? '—' : `₹${fmt(o?.monthRevenue)}`}
            sub={loading ? '' : `₹${fmt(o?.totalRevenue)} all time`} />
        )}
        <StatCard label="Total Appointments"   icon="🗓" color="#f59e0b"
          value={loading ? '—' : fmt(o?.totalAppointments)} />
      </div>

      <div className="dashboard-grid">
        {showRevenue && (
          <div className="card">
            <h2 className="card-title">Revenue — Last 6 Months</h2>
            {loading
              ? <SkeletonCard lines={4} />
              : <MiniBar data={data?.monthlyRevenue} />}
          </div>
        )}

        <div className="card">
          <h2 className="card-title">Appointments by Status</h2>
          {loading
            ? <SkeletonCard lines={4} />
            : !data?.appointmentsByStatus?.length
              ? <p className="chart-empty">No appointments yet.</p>
              : (
                <div className="status-breakdown">
                  {data.appointmentsByStatus.map(s => (
                    <div key={s.status} className="breakdown-row">
                      <StatusBadge value={s.status} />
                      <div className="breakdown-bar-wrap">
                        <div className="breakdown-bar"
                          style={{ width: `${Math.round((s.count / o.totalAppointments) * 100)}%` }} />
                      </div>
                      <span className="breakdown-count">{s.count}</span>
                    </div>
                  ))}
                </div>
              )
          }
        </div>

        <div className="card">
          <h2 className="card-title">Top Doctors</h2>
          {loading
            ? <SkeletonCard lines={3} />
            : !data?.topDoctors?.length
              ? <p className="chart-empty">No doctors yet.</p>
              : (
                <table className="mini-table">
                  <tbody>
                    {data.topDoctors.map((d, i) => (
                      <tr key={i}>
                        <td className="mini-table__rank">#{i + 1}</td>
                        <td>
                          <strong className="mini-table__name">{d.name}</strong>
                          <span className="mini-table__sub">{d.specialization || 'General'}</span>
                        </td>
                        <td className="mini-table__metric">{d.appointmentCount} appts</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
          }
        </div>

        <div className="card">
          <h2 className="card-title">Recent Patients</h2>
          {loading
            ? <SkeletonCard lines={3} />
            : !data?.recentPatients?.length
              ? <p className="chart-empty">No patients yet.</p>
              : (
                <table className="mini-table">
                  <tbody>
                    {data.recentPatients.map(p => (
                      <tr key={p.id}>
                        <td>
                          <strong className="mini-table__name">{p.name}</strong>
                          <span className="mini-table__sub">{p.phone || '—'}</span>
                        </td>
                        <td className="mini-table__metric" style={{ color: '#94a3b8' }}>
                          {new Date(p.created_at).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
          }
        </div>
      </div>
    </div>
  );
}

// ── Page entry point ──────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  if (user?.role === 'doctor') return <DoctorDashboard user={user} />;
  return <AdminDashboard user={user} role={user?.role} />;
}
