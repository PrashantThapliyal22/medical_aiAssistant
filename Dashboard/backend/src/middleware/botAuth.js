const { query } = require('../config/database');

// ── Ensure bot_tokens table exists on first load ──────────────────────────────
async function ensureBotTable() {
  await query(`
    CREATE TABLE IF NOT EXISTS bot_tokens (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      clinic_id    UUID NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
      name         VARCHAR(100) NOT NULL,
      token        VARCHAR(64) NOT NULL UNIQUE,
      created_by   UUID REFERENCES users(id),
      last_used_at TIMESTAMPTZ,
      is_active    BOOLEAN DEFAULT TRUE,
      created_at   TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await query(`
    CREATE INDEX IF NOT EXISTS idx_bot_tokens_token  ON bot_tokens(token)
  `);
}
ensureBotTable().catch(err => console.warn('[BOT] table init:', err.message));

/**
 * botAuthenticate — validates X-Bot-Token header.
 * Attaches { clinicId, tokenId } to req.bot.
 */
async function botAuthenticate(req, res, next) {
  const token = req.headers['x-bot-token'];
  if (!token) {
    return res.status(401).json({ error: 'Missing X-Bot-Token header' });
  }

  const { rows } = await query(
    `SELECT id, clinic_id FROM bot_tokens
     WHERE token = $1 AND is_active = TRUE`,
    [token]
  );

  if (!rows[0]) {
    return res.status(401).json({ error: 'Invalid or revoked bot token' });
  }

  // Update last_used_at (fire-and-forget)
  query(
    `UPDATE bot_tokens SET last_used_at = NOW() WHERE id = $1`,
    [rows[0].id]
  ).catch(() => {});

  req.bot = { clinicId: rows[0].clinic_id, tokenId: rows[0].id };
  next();
}

module.exports = { botAuthenticate };
