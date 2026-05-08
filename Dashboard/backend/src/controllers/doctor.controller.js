const bcrypt       = require('bcryptjs');
const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');
const subSvc       = require('../services/subscription.service');

async function list(req, res) {
  const { rows } = await query(
    `SELECT id, name, specialization, phone, email,
            available_days, is_active, created_at, user_id
     FROM doctors
     WHERE clinic_id = $1
     ORDER BY name ASC`,
    [req.user.clinicId]
  );
  res.json({ doctors: rows });
}

async function create(req, res) {
  const {
    name, specialization, phone, email, availableDays,
    // optional login account fields
    createAccount = false, password,
  } = req.body;

  if (!name) return res.status(400).json({ error: 'name is required' });

  await subSvc.gate(req.user.clinicId, 'doctors');  // 402 if at plan limit

  if (createAccount && !password) {
    return res.status(400).json({ error: 'password is required when createAccount is true' });
  }
  if (createAccount && !email) {
    return res.status(400).json({ error: 'email is required when createAccount is true' });
  }
  if (createAccount && password.length < 8) {
    return res.status(400).json({ error: 'password must be at least 8 characters' });
  }

  // Check email uniqueness for user account
  if (createAccount) {
    const { rows: existing } = await query(
      `SELECT id FROM users WHERE email = $1`, [email]
    );
    if (existing[0]) {
      return res.status(409).json({ error: 'A user with this email already exists' });
    }
  }

  const doctorId = uuid();

  // Insert doctor profile
  const { rows } = await query(
    `INSERT INTO doctors (id, clinic_id, name, specialization, phone, email, available_days)
     VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
    [
      doctorId, req.user.clinicId, name, specialization || null,
      phone || null, email || null,
      availableDays || ['Mon','Tue','Wed','Thu','Fri'],
    ]
  );
  const doctor = rows[0];

  // Optionally create a login account for this doctor
  let userAccount = null;
  if (createAccount) {
    const newUserId = uuid();
    const hash = await bcrypt.hash(password, 12);
    const { rows: userRows } = await query(
      `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
       VALUES ($1, $2, $3, $4, $5, 'doctor')
       RETURNING id, name, email, role, created_at`,
      [newUserId, req.user.clinicId, name, email, hash]
    );
    userAccount = userRows[0];
    // Link the user account to the doctor profile
    await query(
      `UPDATE doctors SET user_id = $1 WHERE id = $2`,
      [newUserId, doctorId]
    );
    doctor.user_id = newUserId;
  }

  res.status(201).json({ doctor, userAccount });
}

async function getById(req, res) {
  const { rows } = await query(
    `SELECT * FROM doctors WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Doctor not found' });
  res.json({ doctor: rows[0] });
}

async function update(req, res) {
  const { name, specialization, phone, email, availableDays, isActive } = req.body;
  const { rows } = await query(
    `UPDATE doctors
     SET name             = COALESCE($1, name),
         specialization   = COALESCE($2, specialization),
         phone            = COALESCE($3, phone),
         email            = COALESCE($4, email),
         available_days   = COALESCE($5, available_days),
         is_active        = COALESCE($6, is_active),
         updated_at       = NOW()
     WHERE id = $7 AND clinic_id = $8
     RETURNING *`,
    [name, specialization, phone, email, availableDays, isActive, req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Doctor not found' });
  res.json({ doctor: rows[0] });
}

async function remove(req, res) {
  const { rowCount } = await query(
    `DELETE FROM doctors WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Doctor not found' });
  res.json({ message: 'Doctor deleted' });
}

module.exports = { list, create, getById, update, remove };
