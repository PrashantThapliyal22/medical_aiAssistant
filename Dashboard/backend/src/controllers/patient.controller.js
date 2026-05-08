const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');
const subSvc       = require('../services/subscription.service');

// Every query is scoped to req.user.clinicId — full multi-tenant isolation.

async function list(req, res) {
  const { rows } = await query(
    `SELECT id, name, email, phone, date_of_birth, created_at
     FROM patients WHERE clinic_id = $1 ORDER BY created_at DESC`,
    [req.user.clinicId]
  );
  res.json({ patients: rows });
}

async function create(req, res) {
  const { name, email, phone, dateOfBirth } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  await subSvc.gate(req.user.clinicId, 'patients');  // 402 if at plan limit

  const { rows } = await query(
    `INSERT INTO patients (id, clinic_id, name, email, phone, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [uuid(), req.user.clinicId, name, email, phone, dateOfBirth]
  );
  res.status(201).json({ patient: rows[0] });
}

async function getById(req, res) {
  const { rows } = await query(
    `SELECT * FROM patients WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Patient not found' });
  res.json({ patient: rows[0] });
}

async function search(req, res) {
  const q = (req.query.q || '').trim();
  if (q.length < 2) return res.json({ patients: [] });
  const like = `%${q}%`;
  const { rows } = await query(
    `SELECT id, name, email, phone
     FROM patients
     WHERE clinic_id = $1 AND (name ILIKE $2 OR phone ILIKE $2)
     ORDER BY name
     LIMIT 10`,
    [req.user.clinicId, like]
  );
  res.json({ patients: rows });
}

async function update(req, res) {
  const { name, email, phone, dateOfBirth } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });
  const { rows } = await query(
    `UPDATE patients
     SET name = $1, email = $2, phone = $3, date_of_birth = $4, updated_at = NOW()
     WHERE id = $5 AND clinic_id = $6
     RETURNING *`,
    [name, email || null, phone || null, dateOfBirth || null, req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Patient not found' });
  res.json({ patient: rows[0] });
}

async function remove(req, res) {
  const { rowCount } = await query(
    `DELETE FROM patients WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Patient not found' });
  res.json({ message: 'Patient deleted' });
}

module.exports = { list, create, getById, search, update, remove };
