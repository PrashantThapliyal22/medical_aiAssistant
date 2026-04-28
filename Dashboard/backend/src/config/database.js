const { Pool } = require('pg');

const pool = new Pool({
  host:     process.env.DB_HOST     || 'localhost',
  port:     parseInt(process.env.DB_PORT) || 5432,
  database: process.env.DB_NAME     || 'clinic_saas',
  user:     process.env.DB_USER     || 'postgres',
  password: process.env.DB_PASSWORD || '',
  max:                     20,
  idleTimeoutMillis:       30_000,
  connectionTimeoutMillis:  2_000,
});

async function testConnection() {
  const client = await pool.connect();
  console.log('✅ PostgreSQL connected');
  client.release();
}

/**
 * Thin query wrapper — logs in dev, auto-manages pool clients.
 */
async function query(text, params) {
  const start = Date.now();
  const res   = await pool.query(text, params);
  if (process.env.NODE_ENV === 'development') {
    console.log(`[DB] ${Date.now() - start}ms | ${text.slice(0, 80)}`);
  }
  return res;
}

module.exports = { pool, query, testConnection };
