/**
 * tests/setup.js
 * Shared test DB helpers — imported per-suite via require('./setup').
 * Each suite gets its own clinic + admin user to stay isolated.
 */
require('dotenv').config({ path: require('path').join(__dirname, '../.env.test') });

const { pool, query } = require('../src/config/database');
const bcrypt          = require('bcryptjs');
const { v4: uuid }    = require('uuid');
const { sign }        = require('../src/config/jwt');

/**
 * Seed a fresh clinic + admin user, return { clinicId, userId, token }
 */
async function seedClinic(name = 'Test Clinic') {
  const clinicId = uuid();
  const userId   = uuid();
  const hash     = await bcrypt.hash('password123', 4); // low cost for tests

  await query(`INSERT INTO clinics (id, name) VALUES ($1, $2)`, [clinicId, name]);
  await query(
    `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
     VALUES ($1, $2, $3, $4, $5, 'admin')`,
    [userId, clinicId, 'Test Admin', `admin-${clinicId}@test.com`, hash]
  );

  const token = sign({ userId, clinicId, role: 'admin' });
  return { clinicId, userId, token };
}

async function seedPatient(clinicId, overrides = {}) {
  const id = uuid();
  await query(
    `INSERT INTO patients (id, clinic_id, name, email, phone)
     VALUES ($1, $2, $3, $4, $5)`,
    [id, clinicId, overrides.name || 'Test Patient',
     overrides.email || `patient-${id}@test.com`, overrides.phone || '9876543210']
  );
  return id;
}

async function seedDoctor(clinicId, overrides = {}) {
  const id = uuid();
  await query(
    `INSERT INTO doctors (id, clinic_id, name, specialization)
     VALUES ($1, $2, $3, $4)`,
    [id, clinicId, overrides.name || 'Test Doctor', overrides.specialization || 'General']
  );
  return id;
}

/**
 * Wipe all tenant data for the given clinic (cascade handles child rows).
 */
async function cleanClinic(clinicId) {
  await query(`DELETE FROM clinics WHERE id = $1`, [clinicId]);
}

afterAll(async () => {
  await pool.end();
});

module.exports = { seedClinic, seedPatient, seedDoctor, cleanClinic };
