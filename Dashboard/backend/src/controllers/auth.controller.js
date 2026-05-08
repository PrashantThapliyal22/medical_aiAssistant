const bcrypt       = require('bcryptjs');
const crypto       = require('crypto');
const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');
const { sign }     = require('../config/jwt');
const emailSvc     = require('../services/email.service');

// Ensure reset token table exists (idempotent, runs once per boot path)
async function ensureResetTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id    UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token      VARCHAR(64) NOT NULL UNIQUE,
      expires_at TIMESTAMPTZ NOT NULL,
      used_at    TIMESTAMPTZ,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
}
ensureResetTable().catch(err => console.warn('[AUTH] reset table init:', err.message));

async function register(req, res) {
  const { name, email, password, clinicName } = req.body;
  if (!name || !email || !password || !clinicName) {
    return res.status(400).json({ error: 'name, email, password and clinicName are required' });
  }

  const clinicId = uuid();
  const userId   = uuid();
  const hash     = await bcrypt.hash(password, 12);

  await query(`INSERT INTO clinics (id, name) VALUES ($1, $2)`, [clinicId, clinicName]);
  await query(
    `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, 'admin')`,
    [userId, clinicId, name, email, hash]
  );

  const token = sign({ userId, clinicId, role: 'admin' });
  res.status(201).json({ token, user: { id: userId, name, email, role: 'admin', clinicId } });
}

async function login(req, res) {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'email and password are required' });
  }

  const { rows } = await query(
    `SELECT id, clinic_id, name, email, password_hash, role, avatar_url FROM users WHERE email = $1`,
    [email]
  );
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: 'Invalid credentials' });
  }

  const token = sign({ userId: user.id, clinicId: user.clinic_id, role: user.role });
  res.json({ token, user: { id: user.id, name: user.name, email: user.email, role: user.role, avatar_url: user.avatar_url || null } });
}

async function me(req, res) {
  const { rows } = await query(
    `SELECT id, clinic_id, name, email, role, avatar_url FROM users WHERE id = $1`,
    [req.user.userId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'User not found' });
  res.json({ user: rows[0] });
}

async function forgotPassword(req, res) {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'email is required' });

  const { rows } = await query(
    `SELECT id, name FROM users WHERE email = $1`,
    [email]
  );

  // Always respond the same way to prevent email enumeration
  if (!rows[0]) {
    return res.json({ message: 'If that email exists, a reset link has been sent.' });
  }

  // Invalidate any existing tokens for this user
  await query(
    `UPDATE password_reset_tokens SET used_at = NOW()
     WHERE user_id = $1 AND used_at IS NULL`,
    [rows[0].id]
  );

  const token     = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

  await query(
    `INSERT INTO password_reset_tokens (user_id, token, expires_at)
     VALUES ($1, $2, $3)`,
    [rows[0].id, token, expiresAt]
  );

  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const resetLink   = `${frontendUrl}/reset-password?token=${token}`;

  await emailSvc.passwordReset({ email, name: rows[0].name, resetLink });

  res.json({ message: 'If that email exists, a reset link has been sent.' });
}

async function resetPassword(req, res) {
  const { token, password } = req.body;
  if (!token || !password) {
    return res.status(400).json({ error: 'token and password are required' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }

  const { rows } = await query(
    `SELECT id, user_id FROM password_reset_tokens
     WHERE token = $1 AND expires_at > NOW() AND used_at IS NULL`,
    [token]
  );
  if (!rows[0]) {
    return res.status(400).json({ error: 'Reset link is invalid or has expired' });
  }

  const hash = await bcrypt.hash(password, 12);

  await Promise.all([
    query(`UPDATE users SET password_hash = $1 WHERE id = $2`, [hash, rows[0].user_id]),
    query(`UPDATE password_reset_tokens SET used_at = NOW() WHERE id = $1`, [rows[0].id]),
  ]);

  res.json({ message: 'Password has been reset. You can now sign in.' });
}

module.exports = { register, login, me, forgotPassword, resetPassword };
