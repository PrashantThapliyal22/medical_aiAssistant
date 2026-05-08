require('dotenv').config();
const app                    = require('./app');
const { testConnection, query } = require('./config/database');
const { startReminderJob }   = require('./jobs/reminderJob');

const PORT = process.env.PORT || 5000;

async function runMigrations() {
  await query(`
    CREATE TABLE IF NOT EXISTS prescriptions (
      id             UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
      clinic_id      UUID        NOT NULL REFERENCES clinics(id)      ON DELETE CASCADE,
      patient_id     UUID        NOT NULL REFERENCES patients(id)     ON DELETE CASCADE,
      doctor_id      UUID        NOT NULL REFERENCES doctors(id)      ON DELETE CASCADE,
      appointment_id UUID        REFERENCES appointments(id)          ON DELETE SET NULL,
      diagnosis      TEXT,
      notes          TEXT,
      valid_until    DATE,
      created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS prescription_items (
      id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
      prescription_id UUID         NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
      drug_name       VARCHAR(255) NOT NULL,
      dosage          VARCHAR(100),
      frequency       VARCHAR(100),
      duration        VARCHAR(100),
      instructions    TEXT,
      sort_order      INT          NOT NULL DEFAULT 0
    )
  `);
  await query(`CREATE INDEX IF NOT EXISTS idx_rx_clinic  ON prescriptions(clinic_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_rx_patient ON prescriptions(patient_id)`);
  await query(`CREATE INDEX IF NOT EXISTS idx_rx_items   ON prescription_items(prescription_id)`);
  await query(`ALTER TABLE patients ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`);
  await query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT`);
}

async function start() {
  await testConnection();
  await runMigrations();
  app.listen(PORT, () => {
    console.log(`✅ Server running  →  http://localhost:${PORT}`);
    console.log(`   Environment     →  ${process.env.NODE_ENV || 'development'}`);
  });

  // Start background jobs (skip in test)
  if (process.env.NODE_ENV !== 'test') {
    startReminderJob();
  }
}

start();

