const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');

async function list(req, res) {
  const { patientId } = req.query;
  let sql = `
    SELECT
      p.id, p.diagnosis, p.notes, p.valid_until, p.created_at,
      p.appointment_id,
      d.id AS doctor_id, d.name AS doctor_name, d.specialization,
      pat.name AS patient_name
    FROM prescriptions p
    JOIN doctors  d   ON d.id  = p.doctor_id
    JOIN patients pat ON pat.id = p.patient_id
    WHERE p.clinic_id = $1
  `;
  const params = [req.user.clinicId];
  if (patientId) { params.push(patientId); sql += ` AND p.patient_id = $${params.length}`; }
  sql += ` ORDER BY p.created_at DESC`;

  const { rows: rxs } = await query(sql, params);
  if (!rxs.length) return res.json({ prescriptions: [] });

  const ids = rxs.map(r => r.id);
  const { rows: items } = await query(
    `SELECT * FROM prescription_items WHERE prescription_id = ANY($1) ORDER BY sort_order`,
    [ids]
  );

  const itemMap = {};
  items.forEach(i => {
    if (!itemMap[i.prescription_id]) itemMap[i.prescription_id] = [];
    itemMap[i.prescription_id].push(i);
  });

  res.json({
    prescriptions: rxs.map(r => ({ ...r, items: itemMap[r.id] || [] })),
  });
}

async function create(req, res) {
  const { patientId, doctorId, appointmentId, diagnosis, notes, validUntil, items = [] } = req.body;
  if (!patientId || !doctorId) {
    return res.status(400).json({ error: 'patientId and doctorId are required' });
  }

  const rxId = uuid();
  const { rows } = await query(
    `INSERT INTO prescriptions
       (id, clinic_id, patient_id, doctor_id, appointment_id, diagnosis, notes, valid_until)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [rxId, req.user.clinicId, patientId, doctorId, appointmentId || null,
     diagnosis || null, notes || null, validUntil || null]
  );
  const rx = rows[0];

  if (items.length) {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      await query(
        `INSERT INTO prescription_items
           (id, prescription_id, drug_name, dosage, frequency, duration, instructions, sort_order)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [uuid(), rxId, it.drugName, it.dosage || null, it.frequency || null,
         it.duration || null, it.instructions || null, i]
      );
    }
  }

  const { rows: saved } = await query(
    `SELECT * FROM prescription_items WHERE prescription_id = $1 ORDER BY sort_order`,
    [rxId]
  );

  res.status(201).json({ prescription: { ...rx, items: saved } });
}

async function remove(req, res) {
  const { rowCount } = await query(
    `DELETE FROM prescriptions WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Prescription not found' });
  res.json({ message: 'Prescription deleted' });
}

module.exports = { list, create, remove };
