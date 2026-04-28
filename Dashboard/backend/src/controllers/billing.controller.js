const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');
const emailSvc     = require('../services/email.service');
const audit        = require('../services/audit.service');

// Generate a human-readable bill number: CLI-00001
async function nextBillNumber(clinicId) {
  const { rows } = await query(
    `SELECT COUNT(*) AS cnt FROM bills WHERE clinic_id = $1`,
    [clinicId]
  );
  const n = parseInt(rows[0].cnt) + 1;
  return `CLI-${String(n).padStart(5, '0')}`;
}

async function list(req, res) {
  const { status, patientId } = req.query;
  let sql = `
    SELECT b.id, b.bill_number, b.status, b.subtotal, b.tax_percent, b.total,
           b.due_date, b.paid_at, b.created_at,
           p.id AS patient_id, p.name AS patient_name
    FROM bills b
    JOIN patients p ON p.id = b.patient_id
    WHERE b.clinic_id = $1
  `;
  const params = [req.user.clinicId];
  if (status)    { params.push(status);    sql += ` AND b.status = $${params.length}`; }
  if (patientId) { params.push(patientId); sql += ` AND b.patient_id = $${params.length}`; }
  sql += ` ORDER BY b.created_at DESC`;

  const { rows } = await query(sql, params);
  res.json({ bills: rows });
}

async function create(req, res) {
  const { patientId, appointmentId, items = [], taxPercent = 18, dueDate, notes } = req.body;

  if (!patientId)    return res.status(400).json({ error: 'patientId is required' });
  if (!items.length) return res.status(400).json({ error: 'At least one line item is required' });

  const subtotal = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
  const total    = +(subtotal * (1 + taxPercent / 100)).toFixed(2);
  const billNum  = await nextBillNumber(req.user.clinicId);
  const billId   = uuid();

  await query(
    `INSERT INTO bills (id, clinic_id, patient_id, appointment_id, bill_number,
                        subtotal, tax_percent, total, due_date, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    [billId, req.user.clinicId, patientId, appointmentId || null, billNum,
     subtotal, taxPercent, total, dueDate || null, notes || null]
  );

  // Insert line items
  for (const item of items) {
    const amount = +(item.quantity * item.unitPrice).toFixed(2);
    await query(
      `INSERT INTO bill_items (id, bill_id, description, quantity, unit_price, amount)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [uuid(), billId, item.description, item.quantity, item.unitPrice, amount]
    );
  }

  const { rows } = await query(
    `SELECT b.*, p.name AS patient_name, p.email AS patient_email
     FROM bills b JOIN patients p ON p.id = b.patient_id WHERE b.id = $1`,
    [billId]
  );

  await audit.log(req, 'CREATE', 'bill', billId, { patientId, billNum, total });

  // Fire bill email (non-blocking)
  if (rows[0].patient_email) {
    const { rows: clinics } = await query(`SELECT name FROM clinics WHERE id = $1`, [req.user.clinicId]);
    emailSvc.billCreated({
      patientName:  rows[0].patient_name,
      patientEmail: rows[0].patient_email,
      billNumber:   billNum,
      total,
      dueDate,
      clinicName:   clinics[0]?.name || 'Your Clinic',
    }).catch(err => console.error('[EMAIL] bill created:', err.message));
  }

  res.status(201).json({ bill: rows[0] });
}

async function getById(req, res) {
  const [{ rows: bills }, { rows: items }] = await Promise.all([
    query(
      `SELECT b.*, p.name AS patient_name FROM bills b
       JOIN patients p ON p.id = b.patient_id
       WHERE b.id = $1 AND b.clinic_id = $2`,
      [req.params.id, req.user.clinicId]
    ),
    query(`SELECT * FROM bill_items WHERE bill_id = $1 ORDER BY rowid`, [req.params.id]),
  ]);
  if (!bills[0]) return res.status(404).json({ error: 'Bill not found' });
  res.json({ bill: { ...bills[0], items } });
}

async function updateStatus(req, res) {
  const { status } = req.body;
  const VALID = ['draft','sent','paid','overdue','cancelled'];
  if (!VALID.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID.join(', ')}` });
  }

  const paidAt = status === 'paid' ? 'NOW()' : 'NULL';
  const { rows } = await query(
    `UPDATE bills
     SET status = $1, paid_at = ${paidAt}, updated_at = NOW()
     WHERE id = $2 AND clinic_id = $3 RETURNING *`,
    [status, req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Bill not found' });
  res.json({ bill: rows[0] });
}

module.exports = { list, create, getById, updateStatus };
