-- ============================================================
-- ClinicOS — Sample Data Seed
-- Run: psql -U postgres -d clinic_saas -f seed_data.sql
-- ============================================================

-- Clean up any previous seed data
DELETE FROM bill_items       WHERE bill_id       IN (SELECT id FROM bills       WHERE clinic_id = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic'));
DELETE FROM bills            WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM appointments     WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM patient_documents WHERE clinic_id    = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM audit_logs       WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM patients         WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM doctors          WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM users            WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM subscriptions    WHERE clinic_id     = (SELECT id FROM clinics WHERE name = 'Sunrise Multispecialty Clinic');
DELETE FROM clinics          WHERE name          = 'Sunrise Multispecialty Clinic';

-- ── 1. Clinic ─────────────────────────────────────────────
INSERT INTO clinics (id, name, phone, address, timezone, onboarding_completed)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Sunrise Multispecialty Clinic',
  '0141-2345678',
  'B-12, Jawahar Nagar, Jaipur, Rajasthan 302004',
  'Asia/Kolkata',
  TRUE
);

-- ── 2. Subscription (free trial) ─────────────────────────
INSERT INTO subscriptions (clinic_id, plan, status, trial_ends_at)
VALUES (
  'aaaaaaaa-0000-0000-0000-000000000001',
  'free', 'trialing',
  NOW() + INTERVAL '14 days'
);

-- ── 3. Users ─────────────────────────────────────────────
-- Password for all users: Demo@1234
-- Hash generated with bcrypt rounds=12
INSERT INTO users (id, clinic_id, name, email, password_hash, role) VALUES
(
  'aaaaaaaa-0000-0000-0000-000000000010',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Aman Arora',
  'admin@sunrise.com',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iGra',
  'admin'
),
(
  'aaaaaaaa-0000-0000-0000-000000000011',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Priya Sharma',
  'priya@sunrise.com',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iGra',
  'doctor'
),
(
  'aaaaaaaa-0000-0000-0000-000000000012',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Neha Receptionist',
  'neha@sunrise.com',
  '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewdBPj4J/HS.iGra',
  'staff'
);

-- ── 4. Doctors ────────────────────────────────────────────
INSERT INTO doctors (id, clinic_id, name, specialization, phone, email, available_days, is_active) VALUES
(
  'aaaaaaaa-0000-0000-0000-000000000020',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Aman Arora',        'General Physician',
  '9876500001', 'aman@sunrise.com',
  ARRAY['Mon','Tue','Wed','Thu','Fri'], TRUE
),
(
  'aaaaaaaa-0000-0000-0000-000000000021',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Priya Sharma',      'Cardiologist',
  '9876500002', 'priya@sunrise.com',
  ARRAY['Mon','Wed','Fri'], TRUE
),
(
  'aaaaaaaa-0000-0000-0000-000000000022',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Arjun Mehta',       'Neurologist',
  '9876500003', 'arjun@sunrise.com',
  ARRAY['Tue','Thu','Sat'], TRUE
),
(
  'aaaaaaaa-0000-0000-0000-000000000023',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Kavya Nair',        'Dermatologist',
  '9876500004', 'kavya@sunrise.com',
  ARRAY['Mon','Tue','Wed','Thu','Fri','Sat'], TRUE
),
(
  'aaaaaaaa-0000-0000-0000-000000000024',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Rohan Verma',       'Orthopedist',
  '9876500005', 'rohan@sunrise.com',
  ARRAY['Mon','Wed','Fri'], TRUE
),
(
  'aaaaaaaa-0000-0000-0000-000000000025',
  'aaaaaaaa-0000-0000-0000-000000000001',
  'Dr. Meera Iyer',        'Pediatrician',
  '9876500006', 'meera@sunrise.com',
  ARRAY['Mon','Tue','Wed','Thu','Fri'], TRUE
);

-- ── 5. Patients ───────────────────────────────────────────
INSERT INTO patients (id, clinic_id, name, email, phone, date_of_birth) VALUES
('aaaaaaaa-0000-0000-0000-000000000030','aaaaaaaa-0000-0000-0000-000000000001','Ramesh Kumar',    'ramesh@gmail.com',  '9911001001','1975-06-15'),
('aaaaaaaa-0000-0000-0000-000000000031','aaaaaaaa-0000-0000-0000-000000000001','Sunita Devi',     'sunita@gmail.com',  '9911001002','1982-03-22'),
('aaaaaaaa-0000-0000-0000-000000000032','aaaaaaaa-0000-0000-0000-000000000001','Vikram Singh',    'vikram@gmail.com',  '9911001003','1990-11-08'),
('aaaaaaaa-0000-0000-0000-000000000033','aaaaaaaa-0000-0000-0000-000000000001','Ananya Patel',    'ananya@gmail.com',  '9911001004','1995-07-30'),
('aaaaaaaa-0000-0000-0000-000000000034','aaaaaaaa-0000-0000-0000-000000000001','Mohan Das',       NULL,                '9911001005','1968-01-12'),
('aaaaaaaa-0000-0000-0000-000000000035','aaaaaaaa-0000-0000-0000-000000000001','Lakshmi Reddy',   'lakshmi@gmail.com', '9911001006','1987-09-19'),
('aaaaaaaa-0000-0000-0000-000000000036','aaaaaaaa-0000-0000-0000-000000000001','Arif Khan',       'arif@gmail.com',    '9911001007','1992-04-03'),
('aaaaaaaa-0000-0000-0000-000000000037','aaaaaaaa-0000-0000-0000-000000000001','Pooja Gupta',     'pooja@gmail.com',   '9911001008','2001-12-25'),
('aaaaaaaa-0000-0000-0000-000000000038','aaaaaaaa-0000-0000-0000-000000000001','Suresh Naidu',    NULL,                '9911001009','1955-08-14'),
('aaaaaaaa-0000-0000-0000-000000000039','aaaaaaaa-0000-0000-0000-000000000001','Deepika Joshi',   'deepika@gmail.com', '9911001010','1998-05-17'),
('aaaaaaaa-0000-0000-0000-000000000040','aaaaaaaa-0000-0000-0000-000000000001','Rajesh Tiwari',   'rajesh@gmail.com',  '9911001011','1972-02-28'),
('aaaaaaaa-0000-0000-0000-000000000041','aaaaaaaa-0000-0000-0000-000000000001','Kavita Sharma',   'kavita@gmail.com',  '9911001012','1985-10-05'),
('aaaaaaaa-0000-0000-0000-000000000042','aaaaaaaa-0000-0000-0000-000000000001','Arun Mishra',     NULL,                '9911001013','1963-07-19'),
('aaaaaaaa-0000-0000-0000-000000000043','aaaaaaaa-0000-0000-0000-000000000001','Nisha Agarwal',   'nisha@gmail.com',   '9911001014','1993-04-11'),
('aaaaaaaa-0000-0000-0000-000000000044','aaaaaaaa-0000-0000-0000-000000000001','Sunil Yadav',     'sunil@gmail.com',   '9911001015','1980-08-23');

-- ── 6. Appointments ───────────────────────────────────────
-- Past completed appointments
INSERT INTO appointments (id, clinic_id, patient_id, doctor_id, scheduled_at, duration_mins, status, reason) VALUES
('aaaaaaaa-0000-0000-0000-000000000050','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000030','aaaaaaaa-0000-0000-0000-000000000020', NOW() - INTERVAL '45 days', 30, 'completed',  'Routine checkup'),
('aaaaaaaa-0000-0000-0000-000000000051','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000031','aaaaaaaa-0000-0000-0000-000000000021', NOW() - INTERVAL '40 days', 45, 'completed',  'Chest pain consultation'),
('aaaaaaaa-0000-0000-0000-000000000052','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000032','aaaaaaaa-0000-0000-0000-000000000022', NOW() - INTERVAL '35 days', 30, 'completed',  'Persistent headache'),
('aaaaaaaa-0000-0000-0000-000000000053','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000033','aaaaaaaa-0000-0000-0000-000000000023', NOW() - INTERVAL '30 days', 30, 'completed',  'Skin rash on arms'),
('aaaaaaaa-0000-0000-0000-000000000054','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000034','aaaaaaaa-0000-0000-0000-000000000024', NOW() - INTERVAL '28 days', 60, 'completed',  'Knee pain'),
('aaaaaaaa-0000-0000-0000-000000000055','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000035','aaaaaaaa-0000-0000-0000-000000000021', NOW() - INTERVAL '25 days', 30, 'completed',  'High blood pressure follow-up'),
('aaaaaaaa-0000-0000-0000-000000000056','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000036','aaaaaaaa-0000-0000-0000-000000000020', NOW() - INTERVAL '22 days', 30, 'completed',  'Fever and cold'),
('aaaaaaaa-0000-0000-0000-000000000057','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000037','aaaaaaaa-0000-0000-0000-000000000025', NOW() - INTERVAL '20 days', 30, 'completed',  'Child vaccination'),
('aaaaaaaa-0000-0000-0000-000000000058','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000038','aaaaaaaa-0000-0000-0000-000000000020', NOW() - INTERVAL '18 days', 30, 'completed',  'Diabetes management'),
('aaaaaaaa-0000-0000-0000-000000000059','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000039','aaaaaaaa-0000-0000-0000-000000000023', NOW() - INTERVAL '15 days', 30, 'completed',  'Acne treatment'),
('aaaaaaaa-0000-0000-0000-000000000060','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000040','aaaaaaaa-0000-0000-0000-000000000022', NOW() - INTERVAL '12 days', 45, 'completed',  'Back pain and numbness'),
('aaaaaaaa-0000-0000-0000-000000000061','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000041','aaaaaaaa-0000-0000-0000-000000000021', NOW() - INTERVAL '10 days', 30, 'completed',  'ECG follow-up'),
('aaaaaaaa-0000-0000-0000-000000000062','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000030','aaaaaaaa-0000-0000-0000-000000000020', NOW() - INTERVAL '8 days',  30, 'cancelled',  'Routine checkup'),
('aaaaaaaa-0000-0000-0000-000000000063','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000042','aaaaaaaa-0000-0000-0000-000000000024', NOW() - INTERVAL '6 days',  60, 'completed',  'Hip replacement consultation'),
('aaaaaaaa-0000-0000-0000-000000000064','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000043','aaaaaaaa-0000-0000-0000-000000000020', NOW() - INTERVAL '4 days',  30, 'no_show',    'General checkup'),
('aaaaaaaa-0000-0000-0000-000000000065','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000044','aaaaaaaa-0000-0000-0000-000000000021', NOW() - INTERVAL '2 days',  30, 'completed',  'Hypertension review'),
-- Today
('aaaaaaaa-0000-0000-0000-000000000066','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000031','aaaaaaaa-0000-0000-0000-000000000021', NOW() + INTERVAL '2 hours', 30, 'confirmed',  'Blood pressure check'),
('aaaaaaaa-0000-0000-0000-000000000067','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000032','aaaaaaaa-0000-0000-0000-000000000022', NOW() + INTERVAL '4 hours', 45, 'scheduled',  'MRI result discussion'),
-- Future
('aaaaaaaa-0000-0000-0000-000000000068','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000033','aaaaaaaa-0000-0000-0000-000000000023', NOW() + INTERVAL '2 days',  30, 'scheduled',  'Skin allergy test'),
('aaaaaaaa-0000-0000-0000-000000000069','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000034','aaaaaaaa-0000-0000-0000-000000000024', NOW() + INTERVAL '3 days',  60, 'scheduled',  'Post-surgery follow-up'),
('aaaaaaaa-0000-0000-0000-000000000070','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000035','aaaaaaaa-0000-0000-0000-000000000020', NOW() + INTERVAL '5 days',  30, 'scheduled',  'Annual health check'),
('aaaaaaaa-0000-0000-0000-000000000071','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000036','aaaaaaaa-0000-0000-0000-000000000025', NOW() + INTERVAL '7 days',  30, 'scheduled',  'Child growth assessment');

-- ── 7. Bills ──────────────────────────────────────────────
INSERT INTO bills (id, clinic_id, patient_id, appointment_id, bill_number, status, subtotal, tax_percent, total, due_date, paid_at) VALUES
-- Paid bills
('aaaaaaaa-0000-0000-0000-000000000080','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000030','aaaaaaaa-0000-0000-0000-000000000050','CLI-00001','paid',  850.00,18, 1003.00, NOW() - INTERVAL '40 days', NOW() - INTERVAL '44 days'),
('aaaaaaaa-0000-0000-0000-000000000081','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000031','aaaaaaaa-0000-0000-0000-000000000051','CLI-00002','paid', 1200.00,18, 1416.00, NOW() - INTERVAL '35 days', NOW() - INTERVAL '39 days'),
('aaaaaaaa-0000-0000-0000-000000000082','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000032','aaaaaaaa-0000-0000-0000-000000000052','CLI-00003','paid',  700.00,18,  826.00, NOW() - INTERVAL '30 days', NOW() - INTERVAL '34 days'),
('aaaaaaaa-0000-0000-0000-000000000083','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000033','aaaaaaaa-0000-0000-0000-000000000053','CLI-00004','paid',  600.00,18,  708.00, NOW() - INTERVAL '25 days', NOW() - INTERVAL '29 days'),
('aaaaaaaa-0000-0000-0000-000000000084','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000034','aaaaaaaa-0000-0000-0000-000000000054','CLI-00005','paid', 2500.00,18, 2950.00, NOW() - INTERVAL '23 days', NOW() - INTERVAL '27 days'),
('aaaaaaaa-0000-0000-0000-000000000085','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000035','aaaaaaaa-0000-0000-0000-000000000055','CLI-00006','paid',  500.00,18,  590.00, NOW() - INTERVAL '20 days', NOW() - INTERVAL '24 days'),
('aaaaaaaa-0000-0000-0000-000000000086','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000036','aaaaaaaa-0000-0000-0000-000000000056','CLI-00007','paid',  450.00,18,  531.00, NOW() - INTERVAL '17 days', NOW() - INTERVAL '21 days'),
('aaaaaaaa-0000-0000-0000-000000000087','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000038','aaaaaaaa-0000-0000-0000-000000000058','CLI-00008','paid',  800.00,18,  944.00, NOW() - INTERVAL '13 days', NOW() - INTERVAL '17 days'),
('aaaaaaaa-0000-0000-0000-000000000088','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000039','aaaaaaaa-0000-0000-0000-000000000059','CLI-00009','paid',  650.00,18,  767.00, NOW() - INTERVAL '10 days', NOW() - INTERVAL '14 days'),
('aaaaaaaa-0000-0000-0000-000000000089','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000040','aaaaaaaa-0000-0000-0000-000000000060','CLI-00010','paid',  950.00,18, 1121.00, NOW() - INTERVAL '7 days',  NOW() - INTERVAL '11 days'),
-- Sent (awaiting payment)
('aaaaaaaa-0000-0000-0000-000000000090','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000041','aaaaaaaa-0000-0000-0000-000000000061','CLI-00011','sent',  750.00,18,  885.00, NOW() + INTERVAL '5 days',  NULL),
('aaaaaaaa-0000-0000-0000-000000000091','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000042','aaaaaaaa-0000-0000-0000-000000000063','CLI-00012','sent', 3500.00,18, 4130.00, NOW() + INTERVAL '7 days',  NULL),
-- Overdue
('aaaaaaaa-0000-0000-0000-000000000092','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000044','aaaaaaaa-0000-0000-0000-000000000065','CLI-00013','overdue', 600.00,18, 708.00, NOW() - INTERVAL '5 days',  NULL),
-- Draft
('aaaaaaaa-0000-0000-0000-000000000093','aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000031',NULL,'CLI-00014','draft', 500.00,18, 590.00, NOW() + INTERVAL '14 days', NULL);

-- ── 8. Bill Items ─────────────────────────────────────────
INSERT INTO bill_items (id, bill_id, description, quantity, unit_price, amount) VALUES
-- CLI-00001
('bbbbbbbb-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000080','Consultation Fee',     1, 500.00, 500.00),
('bbbbbbbb-0000-0000-0000-000000000002','aaaaaaaa-0000-0000-0000-000000000080','Blood Test (CBC)',     1, 350.00, 350.00),
-- CLI-00002
('bbbbbbbb-0000-0000-0000-000000000003','aaaaaaaa-0000-0000-0000-000000000081','Cardiology Consultation', 1, 800.00, 800.00),
('bbbbbbbb-0000-0000-0000-000000000004','aaaaaaaa-0000-0000-0000-000000000081','ECG',                  1, 200.00, 200.00),
('bbbbbbbb-0000-0000-0000-000000000005','aaaaaaaa-0000-0000-0000-000000000081','Stress Test',          1, 200.00, 200.00),
-- CLI-00003
('bbbbbbbb-0000-0000-0000-000000000006','aaaaaaaa-0000-0000-0000-000000000082','Neurology Consultation',1, 700.00, 700.00),
-- CLI-00004
('bbbbbbbb-0000-0000-0000-000000000007','aaaaaaaa-0000-0000-0000-000000000083','Dermatology Consultation',1,500.00,500.00),
('bbbbbbbb-0000-0000-0000-000000000008','aaaaaaaa-0000-0000-0000-000000000083','Patch Test',           1, 100.00, 100.00),
-- CLI-00005
('bbbbbbbb-0000-0000-0000-000000000009','aaaaaaaa-0000-0000-0000-000000000084','Orthopedic Consultation',1,700.00,700.00),
('bbbbbbbb-0000-0000-0000-000000000010','aaaaaaaa-0000-0000-0000-000000000084','X-Ray (Knee)',         2, 600.00,1200.00),
('bbbbbbbb-0000-0000-0000-000000000011','aaaaaaaa-0000-0000-0000-000000000084','Physiotherapy Session', 2, 300.00, 600.00),
-- CLI-00006
('bbbbbbbb-0000-0000-0000-000000000012','aaaaaaaa-0000-0000-0000-000000000085','Consultation Fee',     1, 500.00, 500.00),
-- CLI-00007
('bbbbbbbb-0000-0000-0000-000000000013','aaaaaaaa-0000-0000-0000-000000000086','Consultation Fee',     1, 300.00, 300.00),
('bbbbbbbb-0000-0000-0000-000000000014','aaaaaaaa-0000-0000-0000-000000000086','Medicines',            1, 150.00, 150.00),
-- CLI-00008
('bbbbbbbb-0000-0000-0000-000000000015','aaaaaaaa-0000-0000-0000-000000000087','Consultation Fee',     1, 500.00, 500.00),
('bbbbbbbb-0000-0000-0000-000000000016','aaaaaaaa-0000-0000-0000-000000000087','HbA1c Blood Test',     1, 300.00, 300.00),
-- CLI-00009
('bbbbbbbb-0000-0000-0000-000000000017','aaaaaaaa-0000-0000-0000-000000000088','Dermatology Consultation',1,500.00,500.00),
('bbbbbbbb-0000-0000-0000-000000000018','aaaaaaaa-0000-0000-0000-000000000088','Medicines',            1, 150.00, 150.00),
-- CLI-00010
('bbbbbbbb-0000-0000-0000-000000000019','aaaaaaaa-0000-0000-0000-000000000089','Neurology Consultation',1,700.00,700.00),
('bbbbbbbb-0000-0000-0000-000000000020','aaaaaaaa-0000-0000-0000-000000000089','MRI Scan',             1, 250.00, 250.00),
-- CLI-00011
('bbbbbbbb-0000-0000-0000-000000000021','aaaaaaaa-0000-0000-0000-000000000090','Cardiology Consultation',1,750.00,750.00),
-- CLI-00012
('bbbbbbbb-0000-0000-0000-000000000022','aaaaaaaa-0000-0000-0000-000000000091','Orthopedic Consultation',1,700.00,700.00),
('bbbbbbbb-0000-0000-0000-000000000023','aaaaaaaa-0000-0000-0000-000000000091','Hip X-Ray',            2, 700.00,1400.00),
('bbbbbbbb-0000-0000-0000-000000000024','aaaaaaaa-0000-0000-0000-000000000091','Physiotherapy',        4, 350.00,1400.00),
-- CLI-00013
('bbbbbbbb-0000-0000-0000-000000000025','aaaaaaaa-0000-0000-0000-000000000092','Consultation Fee',     1, 500.00, 500.00),
('bbbbbbbb-0000-0000-0000-000000000026','aaaaaaaa-0000-0000-0000-000000000092','Blood Test',           1, 100.00, 100.00),
-- CLI-00014
('bbbbbbbb-0000-0000-0000-000000000027','aaaaaaaa-0000-0000-0000-000000000093','Consultation Fee',     1, 500.00, 500.00);

-- ── 9. Audit log entries ──────────────────────────────────
INSERT INTO audit_logs (clinic_id, user_id, action, entity, entity_id, meta, ip_address) VALUES
('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000010','CREATE','patient','aaaaaaaa-0000-0000-0000-000000000030','{"name":"Ramesh Kumar"}','192.168.1.10'),
('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000010','CREATE','doctor', 'aaaaaaaa-0000-0000-0000-000000000021','{"name":"Dr. Priya Sharma"}','192.168.1.10'),
('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000011','CREATE','appointment','aaaaaaaa-0000-0000-0000-000000000050','{"patientId":"...","doctorId":"..."}','192.168.1.11'),
('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000012','CREATE','bill','aaaaaaaa-0000-0000-0000-000000000080','{"billNumber":"CLI-00001","total":1003}','192.168.1.12'),
('aaaaaaaa-0000-0000-0000-000000000001','aaaaaaaa-0000-0000-0000-000000000012','STATUS_CHANGE','bill','aaaaaaaa-0000-0000-0000-000000000080','{"status":"paid"}','192.168.1.12');

-- ── Done ─────────────────────────────────────────────────
SELECT 'clinics'      AS table_name, COUNT(*) AS rows FROM clinics      WHERE name = 'Sunrise Multispecialty Clinic'
UNION ALL
SELECT 'users',        COUNT(*) FROM users        WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001'
UNION ALL
SELECT 'doctors',      COUNT(*) FROM doctors      WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001'
UNION ALL
SELECT 'patients',     COUNT(*) FROM patients     WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001'
UNION ALL
SELECT 'appointments', COUNT(*) FROM appointments WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001'
UNION ALL
SELECT 'bills',        COUNT(*) FROM bills        WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001'
UNION ALL
SELECT 'bill_items',   COUNT(*) FROM bill_items   WHERE bill_id IN (SELECT id FROM bills WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001')
UNION ALL
SELECT 'audit_logs',   COUNT(*) FROM audit_logs   WHERE clinic_id = 'aaaaaaaa-0000-0000-0000-000000000001';
