const { query } = require('../config/database');

/**
 * audit.log(req, action, entity, entityId, meta?)
 *
 * Usage (in any controller):
 *   await audit.log(req, 'CREATE', 'patient', patient.id);
 *   await audit.log(req, 'STATUS_CHANGE', 'appointment', id, { from: 'scheduled', to: 'completed' });
 */
async function log(req, action, entity, entityId, meta = null) {
  try {
    await query(
      `INSERT INTO audit_logs (clinic_id, user_id, action, entity, entity_id, meta, ip_address)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        req.user?.clinicId,
        req.user?.userId,
        action,
        entity,
        entityId,
        meta ? JSON.stringify(meta) : null,
        req.ip || req.headers['x-forwarded-for'] || null,
      ]
    );
  } catch (err) {
    // Audit failures must never crash the main request
    console.error('[AUDIT] Failed to write log:', err.message);
  }
}

async function list(clinicId, { entity, userId, limit = 50, offset = 0 } = {}) {
  let sql = `
    SELECT a.id, a.action, a.entity, a.entity_id, a.meta,
           a.ip_address, a.created_at,
           u.name AS user_name, u.email AS user_email
    FROM audit_logs a
    LEFT JOIN users u ON u.id = a.user_id
    WHERE a.clinic_id = $1
  `;
  const params = [clinicId];

  if (entity) { params.push(entity); sql += ` AND a.entity = $${params.length}`; }
  if (userId) { params.push(userId); sql += ` AND a.user_id = $${params.length}`; }

  params.push(limit, offset);
  sql += ` ORDER BY a.created_at DESC LIMIT $${params.length - 1} OFFSET $${params.length}`;

  const { rows } = await query(sql, params);
  return rows;
}

module.exports = { log, list };
