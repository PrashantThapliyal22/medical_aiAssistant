const bcrypt   = require('bcryptjs');
const { query } = require('../config/database');
const subSvc   = require('../services/subscription.service');

async function getClinic(req, res) {
  const { rows } = await query(
    `SELECT id, name, created_at FROM clinics WHERE id = $1`,
    [req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Clinic not found' });
  res.json({ clinic: rows[0] });
}

async function updateClinic(req, res) {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const { rows } = await query(
    `UPDATE clinics SET name = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
    [name, req.user.clinicId]
  );
  res.json({ clinic: rows[0] });
}

async function getUsers(req, res) {
  const { rows } = await query(
    `SELECT id, name, email, role, created_at FROM users WHERE clinic_id = $1 ORDER BY created_at ASC`,
    [req.user.clinicId]
  );
  res.json({ users: rows });
}

async function inviteUser(req, res) {
  const { name, email, password, role = 'staff' } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: 'name, email and password are required' });
  }

  const VALID_ROLES = ['admin', 'doctor', 'staff'];
  if (!VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${VALID_ROLES.join(', ')}` });
  }

  await subSvc.gate(req.user.clinicId, 'users');  // 402 if at plan limit

  const { v4: uuid } = require('uuid');
  const hash = await bcrypt.hash(password, 12);

  const { rows } = await query(
    `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, email, role, created_at`,
    [uuid(), req.user.clinicId, name, email, hash, role]
  );
  res.status(201).json({ user: rows[0] });
}

async function updatePassword(req, res) {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ error: 'currentPassword and newPassword are required' });
  }
  if (newPassword.length < 8) {
    return res.status(400).json({ error: 'newPassword must be at least 8 characters' });
  }

  const { rows } = await query(
    `SELECT password_hash FROM users WHERE id = $1`,
    [req.user.userId]
  );
  if (!rows[0] || !(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
    return res.status(401).json({ error: 'Current password is incorrect' });
  }

  const hash = await bcrypt.hash(newPassword, 12);
  await query(
    `UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2`,
    [hash, req.user.userId]
  );
  res.json({ message: 'Password updated successfully' });
}

module.exports = { getClinic, updateClinic, getUsers, inviteUser, updatePassword };
