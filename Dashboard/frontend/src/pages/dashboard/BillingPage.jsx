import { useState, useEffect } from 'react';
import { Link }       from 'react-router-dom';
import { useBills }   from '../../hooks/useBills';
import { usePatients } from '../../hooks/usePatients';
import { useToast }   from '../../contexts/ToastContext';
import Button          from '../../components/common/Button';
import Input           from '../../components/common/Input';
import StatusBadge     from '../../components/common/StatusBadge';
import Pagination      from '../../components/common/Pagination';
import { SkeletonTable } from '../../components/common/Skeleton';
import './BillingPage.css';

function LineItemRow({ item, onChange, onRemove }) {
  const amount = (+(item.quantity || 0) * +(item.unitPrice || 0)).toFixed(2);
  return (
    <div className="line-item">
      <input
        className="input-field line-item__desc"
        placeholder="Description"
        value={item.description}
        onChange={e => onChange('description', e.target.value)}
        required
      />
      <input
        className="input-field line-item__qty"
        type="number" min="1" placeholder="Qty"
        value={item.quantity}
        onChange={e => onChange('quantity', e.target.value)}
      />
      <input
        className="input-field line-item__price"
        type="number" min="0" placeholder="Unit Price (₹)"
        value={item.unitPrice}
        onChange={e => onChange('unitPrice', e.target.value)}
      />
      <span className="line-item__amount">₹{amount}</span>
      <button type="button" className="line-item__remove" onClick={onRemove}>✕</button>
    </div>
  );
}

function BillModal({ onClose, onCreate, patients }) {
  const toast = useToast();
  const [patientId, setPatientId] = useState('');
  const [taxPercent, setTax]      = useState(18);
  const [dueDate, setDueDate]     = useState('');
  const [items, setItems]         = useState([
    { description: '', quantity: 1, unitPrice: '' },
  ]);
  const [busy, setBusy] = useState(false);

  const setItem = (i, field, val) =>
    setItems(prev => prev.map((it, idx) => idx === i ? { ...it, [field]: val } : it));

  const subtotal = items.reduce((s, i) => s + (+(i.quantity) * +(i.unitPrice || 0)), 0);
  const total    = +(subtotal * (1 + taxPercent / 100)).toFixed(2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await onCreate({ patientId, items, taxPercent: +taxPercent, dueDate });
      toast.showToast('Bill created successfully', 'success');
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
              <label className="input-label">Patient *</label>
              <select className="input-field" value={patientId}
                onChange={e => setPatientId(e.target.value)} required>
                <option value="">Select patient…</option>
                {patients.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <Input label="Due Date" type="date" value={dueDate}
              onChange={e => setDueDate(e.target.value)} style={{ flex: 1 }} />
            <Input label="GST %" type="number" min={0} max={100} value={taxPercent}
              onChange={e => setTax(e.target.value)} style={{ flex: 1 }} />
          </div>

          <div>
            <p className="input-label" style={{ marginBottom:'.5rem' }}>Line Items</p>
            {items.map((item, i) => (
              <LineItemRow
                key={i}
                item={item}
                onChange={(f, v) => setItem(i, f, v)}
                onRemove={() => setItems(prev => prev.filter((_, idx) => idx !== i))}
              />
            ))}
            <Button
              type="button" variant="ghost" size="sm"
              onClick={() => setItems(p => [...p, { description:'', quantity:1, unitPrice:'' }])}
              style={{ marginTop:'.5rem' }}
            >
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

const BILL_STATUSES = ['draft','sent','paid','overdue','cancelled'];

export default function BillingPage() {
  const toast = useToast();
  const { bills, loading, error, create, updateStatus } = useBills();
  const { patients } = usePatients();
  const [showModal, setShowModal] = useState(false);
  const [filter,    setFilter]    = useState('');
  const [searchQ,   setSearchQ]   = useState('');
  const [page,      setPage]      = useState(1);
  const [pageSize,  setPageSize]  = useState(20);

  const filtered = bills.filter(b => {
    const q = searchQ.trim().toLowerCase();
    const matchSearch = !q ||
      b.patient_name?.toLowerCase().includes(q) ||
      b.bill_number?.toLowerCase().includes(q);
    const matchStatus = !filter || b.status === filter;
    return matchSearch && matchStatus;
  });

  useEffect(() => { setPage(1); }, [filter, searchQ]);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const totalRevenue = bills
    .filter(b => b.status === 'paid')
    .reduce((s, b) => s + +b.total, 0);

  const fmt = (d) => d ? new Date(d).toLocaleDateString('en-IN') : '—';

  const handleStatusChange = async (id, status) => {
    try {
      await updateStatus(id, status);
      toast.showToast(`Bill marked as ${status}`, 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Billing</h1>
          <p className="page-subtitle">
            {(searchQ || filter) ? `${filtered.length} of ${bills.length}` : bills.length} bills
            {' '}· ₹{totalRevenue.toLocaleString('en-IN')} collected
          </p>
        </div>
        <div style={{ display:'flex', gap:'.75rem', alignItems:'center', flexWrap:'wrap' }}>
          <input
            className="input-field"
            style={{ padding:'.55rem .9rem', fontSize:'.875rem', minWidth:'180px' }}
            placeholder="Search patient or bill #…"
            value={searchQ}
            onChange={e => setSearchQ(e.target.value)}
          />
          <select
            className="input-field"
            style={{ padding:'.55rem .9rem', fontSize:'.875rem' }}
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="">All statuses</option>
            {BILL_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          {(searchQ || filter) && (
            <button
              className="btn btn--ghost btn--sm"
              onClick={() => { setSearchQ(''); setFilter(''); }}
            >
              Clear
            </button>
          )}
          <Button onClick={() => setShowModal(true)}>+ New Bill</Button>
        </div>
      </div>

      <div className="card">
        {loading && <SkeletonTable rows={8} cols={7} />}
        {error   && <div className="auth-error">{error}</div>}
        {!loading && !error && (
          filtered.length === 0 ? (
            <div className="empty-state">
              <h3>{(searchQ || filter) ? 'No matches found' : 'No bills yet'}</h3>
              <p>{(searchQ || filter) ? 'Try a different name, bill number, or status.' : 'Create your first bill with "+ New Bill".'}</p>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Bill #</th>
                    <th>Patient</th>
                    <th>Total</th>
                    <th>Status</th>
                    <th>Due Date</th>
                    <th>Paid On</th>
                    <th>Update</th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map(b => (
                    <tr key={b.id}>
                      <td><code style={{ fontSize:'.8rem' }}>{b.bill_number}</code></td>
                      <td>
                        <Link
                          to={`/dashboard/patients/${b.patient_id}`}
                          style={{ color:'#4f46e5', textDecoration:'none', fontWeight:600 }}
                        >
                          {b.patient_name}
                        </Link>
                      </td>
                      <td><strong>₹{Number(b.total).toLocaleString('en-IN')}</strong></td>
                      <td><StatusBadge value={b.status} /></td>
                      <td>{fmt(b.due_date)}</td>
                      <td>{fmt(b.paid_at)}</td>
                      <td>
                        <select
                          className="input-field"
                          style={{ padding:'.3rem .6rem', fontSize:'.78rem' }}
                          value={b.status}
                          onChange={e => handleStatusChange(b.id, e.target.value)}
                        >
                          {BILL_STATUSES.map(s => (
                            <option key={s} value={s}>{s}</option>
                          ))}
                        </select>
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

      {showModal && (
        <BillModal
          onClose={() => setShowModal(false)}
          onCreate={create}
          patients={patients}
        />
      )}
    </div>
  );
}
