const bcrypt       = require('bcryptjs');
const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');
const { sign }     = require('../config/jwt');

// On boot: make clinic_id nullable (superadmin has no clinic) and promote aman@clinic.com
async function ensureSuperAdminSchema() {
  // Make clinic_id nullable so superadmin users have clinic_id = NULL
  await query(`
    DO $$
    BEGIN
      IF EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_name = 'users' AND column_name = 'clinic_id' AND is_nullable = 'NO'
      ) THEN
        ALTER TABLE users ALTER COLUMN clinic_id DROP NOT NULL;
      END IF;
    END $$
  `);

  // Promote aman@clinic.com to superadmin (idempotent)
  await query(`
    UPDATE users SET role = 'superadmin', clinic_id = NULL
    WHERE email = 'aman@clinic.com' AND role != 'superadmin'
  `);
}
ensureSuperAdminSchema().catch(err => console.warn('[SUPER] schema init:', err.message));

async function listClinics(_req, res) {
  const { rows } = await query(`
    SELECT
      c.id, c.name, c.created_at,
      COUNT(DISTINCT u.id) FILTER (WHERE u.role != 'superadmin') AS user_count,
      COUNT(DISTINCT p.id)                                        AS patient_count,
      s.plan,
      COALESCE(s.status::text, 'none')                            AS sub_status,
      s.current_period_end
    FROM clinics c
    LEFT JOIN users   u ON u.clinic_id = c.id
    LEFT JOIN patients p ON p.clinic_id = c.id
    LEFT JOIN subscriptions s ON s.clinic_id = c.id
    GROUP BY c.id, c.name, c.created_at, s.plan, s.status, s.current_period_end
    ORDER BY c.created_at DESC
  `);
  res.json({ clinics: rows });
}

async function getClinic(req, res) {
  const { id } = req.params;

  const [clinicRes, usersRes, statsRes] = await Promise.all([
    query(`SELECT * FROM clinics WHERE id = $1`, [id]),
    query(
      `SELECT id, name, email, role, created_at FROM users
       WHERE clinic_id = $1 ORDER BY created_at`,
      [id]
    ),
    query(
      `SELECT
         (SELECT COUNT(*) FROM patients     WHERE clinic_id = $1) AS patients,
         (SELECT COUNT(*) FROM appointments WHERE clinic_id = $1) AS appointments,
         (SELECT COUNT(*) FROM bills        WHERE clinic_id = $1) AS bills`,
      [id]
    ),
  ]);

  if (!clinicRes.rows[0]) return res.status(404).json({ error: 'Clinic not found' });

  res.json({
    clinic:  clinicRes.rows[0],
    users:   usersRes.rows,
    stats:   statsRes.rows[0],
  });
}

async function createClinic(req, res) {
  const { clinicName, adminName, adminEmail, adminPassword } = req.body;
  if (!clinicName || !adminName || !adminEmail || !adminPassword) {
    return res.status(400).json({ error: 'clinicName, adminName, adminEmail, adminPassword are required' });
  }
  if (adminPassword.length < 8) {
    return res.status(400).json({ error: 'adminPassword must be at least 8 characters' });
  }

  const { rows: existing } = await query(
    `SELECT id FROM users WHERE email = $1`, [adminEmail]
  );
  if (existing[0]) return res.status(409).json({ error: 'Email already in use' });

  const clinicId = uuid();
  const userId   = uuid();
  const hash     = await bcrypt.hash(adminPassword, 12);

  await query(`INSERT INTO clinics (id, name) VALUES ($1, $2)`, [clinicId, clinicName]);
  await query(
    `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, 'admin')`,
    [userId, clinicId, adminName, adminEmail, hash]
  );
  // Create default subscription row
  await query(
    `INSERT INTO subscriptions (clinic_id, plan, status)
     VALUES ($1, 'starter', 'active')
     ON CONFLICT (clinic_id) DO NOTHING`,
    [clinicId]
  ).catch(() => {}); // subscriptions table may not have a unique constraint — safe to ignore

  res.status(201).json({
    clinic: { id: clinicId, name: clinicName },
    admin:  { id: userId, email: adminEmail },
  });
}

async function updateClinic(req, res) {
  const { name } = req.body;
  const { rows } = await query(
    `UPDATE clinics SET name = COALESCE($1, name), updated_at = NOW()
     WHERE id = $2 RETURNING *`,
    [name, req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Clinic not found' });
  res.json({ clinic: rows[0] });
}

async function revokeSubscription(req, res) {
  const { rows } = await query(
    `UPDATE subscriptions SET status = 'cancelled', updated_at = NOW()
     WHERE clinic_id = $1 RETURNING *`,
    [req.params.id]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Subscription not found for this clinic' });
  res.json({ subscription: rows[0], message: 'Subscription revoked' });
}

async function restoreSubscription(req, res) {
  const { plan = 'starter' } = req.body;

  // Try update first; if no row, insert
  const { rows } = await query(
    `UPDATE subscriptions SET status = 'active', plan = $1, updated_at = NOW()
     WHERE clinic_id = $2 RETURNING *`,
    [plan, req.params.id]
  );

  if (rows[0]) return res.json({ subscription: rows[0], message: 'Subscription restored' });

  const { rows: inserted } = await query(
    `INSERT INTO subscriptions (clinic_id, plan, status) VALUES ($1, $2, 'active') RETURNING *`,
    [req.params.id, plan]
  );
  res.json({ subscription: inserted[0], message: 'Subscription created and activated' });
}

async function deleteClinic(req, res) {
  const { rowCount } = await query(
    `DELETE FROM clinics WHERE id = $1`, [req.params.id]
  );
  if (!rowCount) return res.status(404).json({ error: 'Clinic not found' });
  res.json({ message: 'Clinic and all associated data permanently deleted' });
}

async function impersonateClinic(req, res) {
  const { id } = req.params;

  const { rows: clinicRows } = await query(`SELECT id, name FROM clinics WHERE id = $1`, [id]);
  if (!clinicRows[0]) return res.status(404).json({ error: 'Clinic not found' });
  const clinic = clinicRows[0];

  const { rows: userRows } = await query(
    `SELECT id, name, email, role, avatar_url FROM users
     WHERE clinic_id = $1 AND role = 'admin'
     ORDER BY created_at LIMIT 1`,
    [id]
  );
  if (!userRows[0]) return res.status(404).json({ error: 'No admin user found for this clinic' });
  const u = userRows[0];

  const token = sign({
    userId: u.id,
    clinicId: id,
    role: 'admin',
    impersonatedBy: req.user.userId,
  });

  res.json({
    token,
    user: { id: u.id, name: u.name, email: u.email, role: u.role, avatar_url: u.avatar_url || null },
    clinic: { id: clinic.id, name: clinic.name },
  });
}

module.exports = {
  listClinics, getClinic, createClinic, updateClinic,
  revokeSubscription, restoreSubscription, deleteClinic,
  impersonateClinic,
};
