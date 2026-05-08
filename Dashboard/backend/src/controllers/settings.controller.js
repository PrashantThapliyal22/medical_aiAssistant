const bcrypt   = require('bcryptjs');
const path     = require('path');
const fs       = require('fs');
const multer   = require('multer');
const { query } = require('../config/database');
const subSvc   = require('../services/subscription.service');

const _avatarStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const dir = path.join(process.cwd(), 'uploads', 'avatars');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.jpg';
    cb(null, `${req.user.userId}${ext}`);
  },
});

const avatarUpload = multer({
  storage: _avatarStorage,
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)) cb(null, true);
    else cb(new Error('Only JPEG, PNG, or WebP images are allowed'));
  },
}).single('avatar');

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

async function uploadAvatarHandler(req, res) {
  if (!req.file) return res.status(400).json({ error: 'No image file provided' });
  const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  await query(
    `UPDATE users SET avatar_url = $1, updated_at = NOW() WHERE id = $2`,
    [avatarUrl, req.user.userId]
  );
  res.json({ avatar_url: avatarUrl });
}

async function getMe(req, res) {
  const { rows } = await query(
    `SELECT id, name, email, role, avatar_url, created_at FROM users WHERE id = $1`,
    [req.user.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });

  let doctorProfile = null;
  if (rows[0].role === 'doctor') {
    const { rows: dr } = await query(
      `SELECT id, name, specialization, phone, email, available_days
       FROM doctors WHERE user_id = $1 AND clinic_id = $2`,
      [req.user.userId, req.user.clinicId]
    );
    doctorProfile = dr[0] || null;
  }

  res.json({ user: rows[0], doctorProfile });
}

async function updateMe(req, res) {
  const { name, email, specialization, phone } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const { rows } = await query(
    `UPDATE users SET name = $1, email = COALESCE($2, email), updated_at = NOW()
     WHERE id = $3 RETURNING id, name, email, role, created_at`,
    [name, email || null, req.user.userId]
  );

  let doctorProfile = null;
  if (rows[0].role === 'doctor') {
    const { rows: dr } = await query(
      `UPDATE doctors
       SET name = $1,
           specialization = COALESCE($2, specialization),
           phone = COALESCE($3, phone),
           updated_at = NOW()
       WHERE user_id = $4 AND clinic_id = $5
       RETURNING id, name, specialization, phone, email, available_days`,
      [name, specialization || null, phone || null, req.user.userId, req.user.clinicId]
    );
    doctorProfile = dr[0] || null;
  }

  res.json({ user: rows[0], doctorProfile });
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

  const userId = uuid();
  const { rows } = await query(
    `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING id, name, email, role, created_at`,
    [userId, req.user.clinicId, name, email, hash, role]
  );

  // Auto-create doctor profile when adding a doctor user
  if (role === 'doctor') {
    await query(
      `INSERT INTO doctors (id, clinic_id, name, email, user_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [uuid(), req.user.clinicId, name, email, userId]
    );
  }

  res.status(201).json({ user: rows[0] });
}

async function updateUser(req, res) {
  const { name, email, role, newPassword } = req.body;
  const targetId = req.params.id;

  // Prevent admin from changing their own role
  if (targetId === req.user.userId && role && role !== req.user.role) {
    return res.status(400).json({ error: 'You cannot change your own role' });
  }

  const VALID_ROLES = ['admin', 'doctor', 'staff'];
  if (role && !VALID_ROLES.includes(role)) {
    return res.status(400).json({ error: `role must be one of: ${VALID_ROLES.join(', ')}` });
  }

  let passwordClause = '';
  const params = [name, email, role, targetId, req.user.clinicId];
  if (newPassword) {
    if (newPassword.length < 8) return res.status(400).json({ error: 'Password must be at least 8 characters' });
    const hash = await bcrypt.hash(newPassword, 12);
    passwordClause = ', password_hash = $6';
    params.push(hash);
  }

  const { rows } = await query(
    `UPDATE users
     SET name = COALESCE($1, name),
         email = COALESCE($2, email),
         role = COALESCE($3, role)
         ${passwordClause},
         updated_at = NOW()
     WHERE id = $4 AND clinic_id = $5
     RETURNING id, name, email, role, created_at`,
    params
  );
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json({ user: rows[0] });
}

async function removeUser(req, res) {
  if (req.params.id === req.user.userId) {
    return res.status(400).json({ error: 'You cannot delete your own account' });
  }
  const { rowCount } = await query(
    `DELETE FROM users WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rowCount) return res.status(404).json({ error: 'User not found' });
  res.json({ message: 'User removed' });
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

async function getReminders(req, res) {
  const { rows } = await query(
    `SELECT reminder_settings FROM clinics WHERE id = $1`,
    [req.user.clinicId]
  );
  const defaults = { enabled: false, channel: 'whatsapp', hours_before: 24 };
  res.json({ reminders: rows[0]?.reminder_settings ?? defaults });
}

async function updateReminders(req, res) {
  const { enabled, channel, hours_before } = req.body;
  const VALID_CHANNELS = ['whatsapp', 'email', 'both'];
  const VALID_HOURS    = [1, 2, 6, 12, 24, 48];

  if (channel && !VALID_CHANNELS.includes(channel))
    return res.status(400).json({ error: `channel must be one of: ${VALID_CHANNELS.join(', ')}` });
  if (hours_before && !VALID_HOURS.includes(Number(hours_before)))
    return res.status(400).json({ error: `hours_before must be one of: ${VALID_HOURS.join(', ')}` });

  const settings = {
    enabled:      !!enabled,
    channel:      channel      || 'whatsapp',
    hours_before: Number(hours_before) || 24,
  };

  const { rows } = await query(
    `UPDATE clinics SET reminder_settings = $1::jsonb, updated_at = NOW()
     WHERE id = $2 RETURNING reminder_settings`,
    [JSON.stringify(settings), req.user.clinicId]
  );
  res.json({ reminders: rows[0].reminder_settings });
}

module.exports = { avatarUpload, uploadAvatarHandler, getMe, updateMe, getClinic, updateClinic, getUsers, inviteUser, updateUser, removeUser, updatePassword, getReminders, updateReminders };
