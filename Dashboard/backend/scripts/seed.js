#!/usr/bin/env node
/**
 * scripts/seed.js
 * Populates a demo clinic with realistic Indian medical data.
 *
 * Usage:
 *   node scripts/seed.js
 *   node scripts/seed.js --clean     # wipe existing demo clinic first
 *   node scripts/seed.js --email admin@demo.com --password demo1234
 *
 * Output: prints login credentials on success.
 */
require('dotenv').config();
const { pool, query } = require('../src/config/database');
const bcrypt          = require('bcryptjs');
const { v4: uuid }    = require('uuid');

// ── Parse CLI args ───────────────────────────────────────────────────────────
const args      = process.argv.slice(2);
const clean     = args.includes('--clean');
const emailArg  = args[args.indexOf('--email') + 1]  || 'admin@demo.clinicos.app';
const passArg   = args[args.indexOf('--password') + 1] || 'Demo@1234';

// ── Seed Data ────────────────────────────────────────────────────────────────
const CLINIC_NAME = 'Sunrise Multispecialty Clinic (Demo)';

const DOCTORS = [
  { name: 'Dr. Priya Sharma',    specialization: 'Cardiologist',   phone: '9876500001', email: 'priya@demo.com' },
  { name: 'Dr. Arjun Mehta',     specialization: 'Neurologist',    phone: '9876500002', email: 'arjun@demo.com' },
  { name: 'Dr. Kavya Nair',      specialization: 'Dermatologist',  phone: '9876500003', email: 'kavya@demo.com' },
  { name: 'Dr. Rohan Verma',     specialization: 'Orthopedist',    phone: '9876500004', email: 'rohan@demo.com' },
  { name: 'Dr. Meera Iyer',      specialization: 'Pediatrician',   phone: '9876500005', email: 'meera@demo.com' },
];

const PATIENTS = [
  { name: 'Ramesh Kumar',    email: 'ramesh@patient.com', phone: '9911001001', dob: '1975-06-15' },
  { name: 'Sunita Devi',     email: 'sunita@patient.com', phone: '9911001002', dob: '1982-03-22' },
  { name: 'Vikram Singh',    email: 'vikram@patient.com', phone: '9911001003', dob: '1990-11-08' },
  { name: 'Ananya Patel',    email: 'ananya@patient.com', phone: '9911001004', dob: '1995-07-30' },
  { name: 'Mohan Das',       email: null,                 phone: '9911001005', dob: '1968-01-12' },
  { name: 'Lakshmi Reddy',   email: 'laxmi@patient.com', phone: '9911001006', dob: '1987-09-19' },
  { name: 'Arif Khan',       email: 'arif@patient.com',  phone: '9911001007', dob: '1992-04-03' },
  { name: 'Pooja Gupta',     email: 'pooja@patient.com', phone: '9911001008', dob: '2001-12-25' },
  { name: 'Suresh Naidu',    email: null,                 phone: '9911001009', dob: '1955-08-14' },
  { name: 'Deepika Joshi',   email: 'deepika@patient.com',phone:'9911001010', dob: '1998-05-17' },
];

const APPOINTMENT_REASONS = [
  'Routine checkup', 'Chest pain consultation', 'Fever and cold',
  'Back pain', 'Skin rash', 'Headache and dizziness', 'Diabetes follow-up',
  'Blood pressure monitoring', 'Joint pain', 'Vaccination',
];

const BILL_ITEMS = [
  { description: 'Consultation Fee',    unitPrice: 500 },
  { description: 'Blood Test (CBC)',    unitPrice: 350 },
  { description: 'ECG',                 unitPrice: 200 },
  { description: 'X-Ray Chest',         unitPrice: 600 },
  { description: 'Urine Analysis',      unitPrice: 150 },
  { description: 'Dressing & Bandage',  unitPrice: 100 },
];

// ── Helpers ──────────────────────────────────────────────────────────────────
function randomFrom(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function daysAgo(n) { return new Date(Date.now() - n * 86400000).toISOString(); }
function daysAhead(n) { return new Date(Date.now() + n * 86400000).toISOString(); }

async function nextBillNumber(clinicId) {
  const { rows } = await query(
    `SELECT COUNT(*) AS cnt FROM bills WHERE clinic_id = $1`, [clinicId]
  );
  return `CLI-${String(parseInt(rows[0].cnt) + 1).padStart(5, '0')}`;
}

// ── Main ─────────────────────────────────────────────────────────────────────
async function seed() {
  console.log('🌱 Starting seed...\n');

  // Optionally wipe existing demo clinic
  if (clean) {
    const { rows } = await query(
      `SELECT id FROM clinics WHERE name = $1`, [CLINIC_NAME]
    );
    if (rows[0]) {
      await query(`DELETE FROM clinics WHERE id = $1`, [rows[0].id]);
      console.log('🗑  Cleaned existing demo clinic\n');
    }
  }

  // 1. Clinic
  const clinicId = uuid();
  await query(
    `INSERT INTO clinics (id, name, phone, address, timezone, onboarding_completed)
     VALUES ($1,$2,$3,$4,$5,TRUE)`,
    [clinicId, CLINIC_NAME, '0141-2345678',
     'B-12, Jawahar Nagar, Jaipur, Rajasthan 302004', 'Asia/Kolkata']
  );
  console.log(`✅ Clinic:   ${CLINIC_NAME}`);

  // 2. Admin user
  const adminId   = uuid();
  const hash      = await bcrypt.hash(passArg, 12);
  await query(
    `INSERT INTO users (id, clinic_id, name, email, password_hash, role)
     VALUES ($1,$2,$3,$4,$5,'admin')`,
    [adminId, clinicId, 'Admin (Demo)', emailArg, hash]
  );
  console.log(`✅ Admin:    ${emailArg}  /  ${passArg}`);

  // 3. Doctors
  const doctorIds = [];
  for (const d of DOCTORS) {
    const id = uuid();
    await query(
      `INSERT INTO doctors (id, clinic_id, name, specialization, phone, email)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, clinicId, d.name, d.specialization, d.phone, d.email]
    );
    doctorIds.push(id);
  }
  console.log(`✅ Doctors:  ${DOCTORS.length} created`);

  // 4. Patients
  const patientIds = [];
  for (const p of PATIENTS) {
    const id = uuid();
    await query(
      `INSERT INTO patients (id, clinic_id, name, email, phone, date_of_birth)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [id, clinicId, p.name, p.email, p.phone, p.dob]
    );
    patientIds.push(id);
  }
  console.log(`✅ Patients: ${PATIENTS.length} created`);

  // 5. Appointments — mix of past (various statuses) and future
  const apptStatuses = ['completed','completed','completed','cancelled','confirmed','scheduled'];
  let apptCount = 0;
  for (let i = 0; i < 30; i++) {
    const isPast     = i < 22;
    const scheduledAt = isPast ? daysAgo(Math.floor(Math.random() * 90) + 1)
                                : daysAhead(Math.floor(Math.random() * 14) + 1);
    const status      = isPast ? randomFrom(apptStatuses) : 'scheduled';

    await query(
      `INSERT INTO appointments
         (id, clinic_id, patient_id, doctor_id, scheduled_at, duration_mins, status, reason)
       VALUES ($1,$2,$3,$4,$5,30,$6,$7)`,
      [
        uuid(), clinicId,
        randomFrom(patientIds),
        randomFrom(doctorIds),
        scheduledAt, status,
        randomFrom(APPOINTMENT_REASONS),
      ]
    );
    apptCount++;
  }
  console.log(`✅ Appointments: ${apptCount} created`);

  // 6. Bills — mix of paid / sent / draft
  const billStatuses = ['paid','paid','paid','sent','draft','overdue'];
  let billCount = 0;
  for (let i = 0; i < 20; i++) {
    const billId   = uuid();
    const billNum  = await nextBillNumber(clinicId);
    const status   = randomFrom(billStatuses);
    const item1    = randomFrom(BILL_ITEMS);
    const item2    = randomFrom(BILL_ITEMS);
    const subtotal = item1.unitPrice + item2.unitPrice;
    const total    = +(subtotal * 1.18).toFixed(2);

    await query(
      `INSERT INTO bills
         (id, clinic_id, patient_id, bill_number, status, subtotal, tax_percent, total,
          due_date, paid_at)
       VALUES ($1,$2,$3,$4,$5,$6,18,$7,$8,$9)`,
      [
        billId, clinicId, randomFrom(patientIds),
        billNum, status, subtotal, total,
        daysAhead(30),
        status === 'paid' ? daysAgo(Math.floor(Math.random() * 60)) : null,
      ]
    );

    for (const item of [item1, item2]) {
      await query(
        `INSERT INTO bill_items (id, bill_id, description, quantity, unit_price, amount)
         VALUES ($1,$2,$3,1,$4,$4)`,
        [uuid(), billId, item.description, item.unitPrice]
      );
    }
    billCount++;
  }
  console.log(`✅ Bills:    ${billCount} created`);

  console.log(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🎉 Demo data seeded successfully!

  Login at: http://localhost:3000/login
  Email:    ${emailArg}
  Password: ${passArg}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
  `);
}

seed()
  .catch(err => { console.error('❌ Seed failed:', err.message); process.exit(1); })
  .finally(() => pool.end());
