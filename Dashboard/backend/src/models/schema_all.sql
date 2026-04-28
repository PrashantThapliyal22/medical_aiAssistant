-- ============================================================
-- ClinicOS — Complete Database Schema
-- Run once:  psql -U postgres -d clinic_saas -f schema_all.sql
-- ============================================================

CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ── Clinics (tenant root) ─────────────────────────────────
CREATE TABLE IF NOT EXISTS clinics (
  id                    UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  name                  VARCHAR(255) NOT NULL,
  phone                 VARCHAR(20),
  address               TEXT,
  timezone              VARCHAR(50)  DEFAULT 'Asia/Kolkata',
  logo_url              VARCHAR(500),
  onboarding_completed  BOOLEAN      NOT NULL DEFAULT FALSE,
  onboarding_step       INT          NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- ── Users ─────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id     UUID         NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name          VARCHAR(255) NOT NULL,
  email         VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT         NOT NULL,
  role          VARCHAR(50)  NOT NULL DEFAULT 'staff',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_clinic ON users(clinic_id);
CREATE INDEX IF NOT EXISTS idx_users_email  ON users(email);

-- ── Patients ──────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS patients (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id     UUID         NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  name          VARCHAR(255) NOT NULL,
  email         VARCHAR(255),
  phone         VARCHAR(20),
  date_of_birth DATE,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_patients_clinic ON patients(clinic_id);

-- ── Doctors ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS doctors (
  id               UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id        UUID         NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  user_id          UUID         REFERENCES users(id)            ON DELETE SET NULL,
  name             VARCHAR(255) NOT NULL,
  specialization   VARCHAR(255),
  phone            VARCHAR(20),
  email            VARCHAR(255),
  available_days   TEXT[]       DEFAULT ARRAY['Mon','Tue','Wed','Thu','Fri'],
  is_active        BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_doctors_clinic ON doctors(clinic_id);

-- ── Appointments ──────────────────────────────────────────
CREATE TYPE IF NOT EXISTS appointment_status AS ENUM (
  'scheduled','confirmed','completed','cancelled','no_show'
);
CREATE TABLE IF NOT EXISTS appointments (
  id            UUID                PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id     UUID                NOT NULL REFERENCES clinics(id)  ON DELETE CASCADE,
  patient_id    UUID                NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
  doctor_id     UUID                NOT NULL REFERENCES doctors(id)  ON DELETE CASCADE,
  scheduled_at  TIMESTAMPTZ         NOT NULL,
  duration_mins INT                 NOT NULL DEFAULT 30,
  status        appointment_status  NOT NULL DEFAULT 'scheduled',
  reason        TEXT,
  notes         TEXT,
  created_at    TIMESTAMPTZ         NOT NULL DEFAULT NOW(),
  updated_at    TIMESTAMPTZ         NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_appointments_clinic  ON appointments(clinic_id);
CREATE INDEX IF NOT EXISTS idx_appointments_patient ON appointments(patient_id);
CREATE INDEX IF NOT EXISTS idx_appointments_doctor  ON appointments(doctor_id);
CREATE INDEX IF NOT EXISTS idx_appointments_date    ON appointments(scheduled_at);

-- ── Bills ─────────────────────────────────────────────────
CREATE TYPE IF NOT EXISTS bill_status AS ENUM (
  'draft','sent','paid','overdue','cancelled'
);
CREATE TABLE IF NOT EXISTS bills (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id       UUID          NOT NULL REFERENCES clinics(id)   ON DELETE CASCADE,
  patient_id      UUID          NOT NULL REFERENCES patients(id)  ON DELETE CASCADE,
  appointment_id  UUID          REFERENCES appointments(id)       ON DELETE SET NULL,
  bill_number     VARCHAR(50)   NOT NULL,
  status          bill_status   NOT NULL DEFAULT 'draft',
  subtotal        NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_percent     NUMERIC(5,2)  NOT NULL DEFAULT 18,
  total           NUMERIC(10,2) NOT NULL DEFAULT 0,
  due_date        DATE,
  paid_at         TIMESTAMPTZ,
  notes           TEXT,
  created_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS bill_items (
  id          UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  bill_id     UUID          NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  description VARCHAR(500)  NOT NULL,
  quantity    NUMERIC(10,2) NOT NULL DEFAULT 1,
  unit_price  NUMERIC(10,2) NOT NULL,
  amount      NUMERIC(10,2) NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_bills_clinic     ON bills(clinic_id);
CREATE INDEX IF NOT EXISTS idx_bills_patient    ON bills(patient_id);
CREATE INDEX IF NOT EXISTS idx_bill_items_bill  ON bill_items(bill_id);

-- ── Audit Logs ────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS audit_logs (
  id          UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id   UUID         NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  user_id     UUID         REFERENCES users(id)            ON DELETE SET NULL,
  action      VARCHAR(50)  NOT NULL,
  entity      VARCHAR(50)  NOT NULL,
  entity_id   UUID,
  meta        JSONB,
  ip_address  VARCHAR(45),
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_clinic  ON audit_logs(clinic_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity  ON audit_logs(entity, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_user    ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);

-- ── Patient Documents ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS patient_documents (
  id            UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id     UUID         NOT NULL REFERENCES clinics(id)   ON DELETE CASCADE,
  patient_id    UUID         NOT NULL REFERENCES patients(id)  ON DELETE CASCADE,
  label         VARCHAR(255) NOT NULL,
  filename      VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type     VARCHAR(100) NOT NULL,
  size_bytes    INT          NOT NULL,
  url           VARCHAR(500) NOT NULL,
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_docs_patient ON patient_documents(patient_id);
CREATE INDEX IF NOT EXISTS idx_docs_clinic  ON patient_documents(clinic_id);

-- ── Subscriptions ─────────────────────────────────────────
CREATE TYPE IF NOT EXISTS plan_name   AS ENUM ('free','starter','pro','enterprise');
CREATE TYPE IF NOT EXISTS plan_status AS ENUM ('active','cancelled','past_due','trialing');

CREATE TABLE IF NOT EXISTS subscriptions (
  id                    UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id             UUID         NOT NULL UNIQUE REFERENCES clinics(id) ON DELETE CASCADE,
  plan                  plan_name    NOT NULL DEFAULT 'free',
  status                plan_status  NOT NULL DEFAULT 'trialing',
  trial_ends_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW() + INTERVAL '14 days',
  current_period_start  TIMESTAMPTZ,
  current_period_end    TIMESTAMPTZ,
  external_customer_id  VARCHAR(255),
  external_sub_id       VARCHAR(255),
  created_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_sub_clinic ON subscriptions(clinic_id);

-- Auto-create free trial subscription when a clinic signs up
CREATE OR REPLACE FUNCTION create_default_subscription()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO subscriptions (clinic_id, plan, status)
  VALUES (NEW.id, 'free', 'trialing');
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS after_clinic_insert ON clinics;
CREATE TRIGGER after_clinic_insert
  AFTER INSERT ON clinics
  FOR EACH ROW EXECUTE FUNCTION create_default_subscription();

-- ── Prescriptions ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS prescriptions (
  id              UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id       UUID         NOT NULL REFERENCES clinics(id)      ON DELETE CASCADE,
  patient_id      UUID         NOT NULL REFERENCES patients(id)     ON DELETE CASCADE,
  doctor_id       UUID         NOT NULL REFERENCES doctors(id)      ON DELETE CASCADE,
  appointment_id  UUID         REFERENCES appointments(id)          ON DELETE SET NULL,
  diagnosis       TEXT,
  notes           TEXT,
  valid_until     DATE,
  created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS prescription_items (
  id              UUID          PRIMARY KEY DEFAULT uuid_generate_v4(),
  prescription_id UUID          NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
  drug_name       VARCHAR(255)  NOT NULL,
  dosage          VARCHAR(100),
  frequency       VARCHAR(100),
  duration        VARCHAR(100),
  instructions    TEXT,
  sort_order      INT           NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_rx_clinic   ON prescriptions(clinic_id);
CREATE INDEX IF NOT EXISTS idx_rx_patient  ON prescriptions(patient_id);
CREATE INDEX IF NOT EXISTS idx_rx_doctor   ON prescriptions(doctor_id);
CREATE INDEX IF NOT EXISTS idx_rx_items    ON prescription_items(prescription_id);

-- ── Notifications ─────────────────────────────────────────
CREATE TYPE IF NOT EXISTS notif_type AS ENUM (
  'appointment_booked', 'appointment_reminder', 'appointment_cancelled',
  'bill_created', 'bill_paid', 'document_uploaded',
  'patient_added', 'system'
);
CREATE TABLE IF NOT EXISTS notifications (
  id          UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id   UUID         NOT NULL REFERENCES clinics(id) ON DELETE CASCADE,
  user_id     UUID         REFERENCES users(id)            ON DELETE CASCADE,
  type        notif_type   NOT NULL,
  title       VARCHAR(255) NOT NULL,
  body        TEXT,
  entity_type VARCHAR(50),
  entity_id   UUID,
  read        BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notif_user    ON notifications(user_id, read);
CREATE INDEX IF NOT EXISTS idx_notif_clinic  ON notifications(clinic_id);
CREATE INDEX IF NOT EXISTS idx_notif_created ON notifications(created_at DESC);

-- ── Patient Portal Tokens ─────────────────────────────────
CREATE TABLE IF NOT EXISTS patient_tokens (
  id          UUID        PRIMARY KEY DEFAULT uuid_generate_v4(),
  clinic_id   UUID        NOT NULL REFERENCES clinics(id)   ON DELETE CASCADE,
  patient_id  UUID        NOT NULL REFERENCES patients(id)  ON DELETE CASCADE,
  token       VARCHAR(64) NOT NULL UNIQUE,
  expires_at  TIMESTAMPTZ NOT NULL DEFAULT NOW() + INTERVAL '7 days',
  used_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_patient_token ON patient_tokens(token);

