const crypto          = require('crypto');
const { v4: uuid }    = require('uuid');
const { query }       = require('../config/database');
const audit           = require('../services/audit.service');
const whatsappSvc     = require('../services/whatsapp.service');
const { calendarLinks } = require('../services/calendar.service');

// ── Helpers ───────────────────────────────────────────────────────────────────

/**
 * Find a patient by phone or email. If not found and name is provided, create them.
 * Returns { patient, created: boolean }
 */
async function findOrCreatePatient(clinicId, { name, phone, email, dateOfBirth }) {
  // Try to find by phone first, then email
  let found = null;

  if (phone) {
    const { rows } = await query(
      `SELECT * FROM patients WHERE clinic_id = $1 AND phone = $2 LIMIT 1`,
      [clinicId, phone]
    );
    found = rows[0] || null;
  }

  if (!found && email) {
    const { rows } = await query(
      `SELECT * FROM patients WHERE clinic_id = $1 AND email = $2 LIMIT 1`,
      [clinicId, email]
    );
    found = rows[0] || null;
  }

  if (found) return { patient: found, created: false };

  // Create new patient — name is required for creation
  if (!name) {
    throw Object.assign(
      new Error('Patient not found. Provide "name" to create a new patient.'),
      { status: 404 }
    );
  }

  const { rows } = await query(
    `INSERT INTO patients (id, clinic_id, name, email, phone, date_of_birth)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [uuid(), clinicId, name, email || null, phone || null, dateOfBirth || null]
  );
  return { patient: rows[0], created: true };
}

/**
 * Resolve a doctor from { id } or { name } or { specialization }.
 * Returns the doctor row.
 */
async function resolveDoctor(clinicId, doctorRef) {
  if (!doctorRef) throw Object.assign(new Error('"doctor" is required'), { status: 400 });

  if (doctorRef.id) {
    const { rows } = await query(
      `SELECT * FROM doctors WHERE id = $1 AND clinic_id = $2`,
      [doctorRef.id, clinicId]
    );
    if (!rows[0]) throw Object.assign(new Error('Doctor not found'), { status: 404 });
    return rows[0];
  }

  if (doctorRef.name) {
    const { rows } = await query(
      `SELECT * FROM doctors
       WHERE clinic_id = $1 AND LOWER(name) LIKE $2
       ORDER BY name LIMIT 1`,
      [clinicId, `%${doctorRef.name.toLowerCase()}%`]
    );
    if (!rows[0]) throw Object.assign(new Error(`No doctor found matching "${doctorRef.name}"`), { status: 404 });
    return rows[0];
  }

  if (doctorRef.specialization) {
    const { rows } = await query(
      `SELECT * FROM doctors
       WHERE clinic_id = $1 AND LOWER(specialization) LIKE $2
       ORDER BY name LIMIT 1`,
      [clinicId, `%${doctorRef.specialization.toLowerCase()}%`]
    );
    if (!rows[0]) throw Object.assign(new Error(`No doctor found for specialization "${doctorRef.specialization}"`), { status: 404 });
    return rows[0];
  }

  throw Object.assign(new Error('doctor must have id, name, or specialization'), { status: 400 });
}

/**
 * Check if doctor has a conflicting appointment at the requested time.
 * durationMins defaults to 30.
 */
async function checkConflict(clinicId, doctorId, scheduledAt, durationMins = 30, excludeId = null) {
  const start = new Date(scheduledAt);
  const end   = new Date(start.getTime() + durationMins * 60 * 1000);

  let sql = `
    SELECT id, scheduled_at, duration_mins FROM appointments
    WHERE clinic_id     = $1
      AND doctor_id     = $2
      AND status       NOT IN ('cancelled', 'no_show')
      AND scheduled_at  < $4
      AND (scheduled_at + (duration_mins || ' minutes')::interval) > $3
  `;
  const params = [clinicId, doctorId, start.toISOString(), end.toISOString()];

  if (excludeId) {
    params.push(excludeId);
    sql += ` AND id != $${params.length}`;
  }

  const { rows } = await query(sql, params);
  return rows[0] || null;
}

// ── Token Management (JWT-authenticated, admin only) ──────────────────────────

async function listTokens(req, res) {
  const { rows } = await query(
    `SELECT id, name, token, is_active, last_used_at, created_at
     FROM bot_tokens
     WHERE clinic_id = $1
     ORDER BY created_at DESC`,
    [req.user.clinicId]
  );
  // Mask token — show first 8 chars + asterisks
  const masked = rows.map(t => ({
    ...t,
    token: t.token.slice(0, 8) + '••••••••••••••••',
  }));
  res.json({ tokens: masked });
}

async function generateToken(req, res) {
  const { name } = req.body;
  if (!name) return res.status(400).json({ error: 'Token name is required' });

  const token = crypto.randomBytes(32).toString('hex');

  const { rows } = await query(
    `INSERT INTO bot_tokens (clinic_id, name, token, created_by)
     VALUES ($1, $2, $3, $4)
     RETURNING id, name, is_active, created_at`,
    [req.user.clinicId, name, token, req.user.userId]
  );

  // Return full token only on creation — it won't be shown again
  res.status(201).json({
    token: { ...rows[0], token },
    message: 'Save this token — it will not be shown again.',
  });
}

async function revokeToken(req, res) {
  const { rows } = await query(
    `UPDATE bot_tokens SET is_active = FALSE
     WHERE id = $1 AND clinic_id = $2
     RETURNING id, name`,
    [req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Token not found' });
  res.json({ message: `Token "${rows[0].name}" revoked` });
}

// ── Bot API endpoints (X-Bot-Token authenticated) ────────────────────────────

/**
 * GET /bot/doctors?specialization=
 * List available doctors (bot-callable).
 */
async function listDoctors(req, res) {
  const { specialization } = req.query;
  let sql = `
    SELECT id, name, specialization, available_days, consultation_fee
    FROM doctors WHERE clinic_id = $1
  `;
  const params = [req.bot.clinicId];
  if (specialization) {
    params.push(`%${specialization.toLowerCase()}%`);
    sql += ` AND LOWER(specialization) LIKE $${params.length}`;
  }
  sql += ` ORDER BY name`;

  const { rows } = await query(sql, params);
  res.json({ doctors: rows });
}

/**
 * POST /bot/patients/lookup
 * Find a patient by phone or email. Returns null if not found (no 404).
 * Body: { phone?, email? }
 */
async function lookupPatient(req, res) {
  const { phone, email } = req.body;
  if (!phone && !email) {
    return res.status(400).json({ error: 'Provide phone or email to look up a patient' });
  }

  let patient = null;

  if (phone) {
    const { rows } = await query(
      `SELECT id, name, email, phone, date_of_birth, created_at
       FROM patients WHERE clinic_id = $1 AND phone = $2 LIMIT 1`,
      [req.bot.clinicId, phone]
    );
    patient = rows[0] || null;
  }

  if (!patient && email) {
    const { rows } = await query(
      `SELECT id, name, email, phone, date_of_birth, created_at
       FROM patients WHERE clinic_id = $1 AND email = $2 LIMIT 1`,
      [req.bot.clinicId, email]
    );
    patient = rows[0] || null;
  }

  res.json({ patient, found: !!patient });
}

/**
 * GET /bot/appointments?phone=&email=&patientId=&date=&status=
 * List appointments for a patient.
 */
async function listAppointments(req, res) {
  const { phone, email, patientId, date, status } = req.query;

  let resolvedPatientId = patientId;

  if (!resolvedPatientId && (phone || email)) {
    const { patient } = await (async () => {
      let p = null;
      if (phone) {
        const { rows } = await query(
          `SELECT id FROM patients WHERE clinic_id = $1 AND phone = $2 LIMIT 1`,
          [req.bot.clinicId, phone]
        );
        p = rows[0];
      }
      if (!p && email) {
        const { rows } = await query(
          `SELECT id FROM patients WHERE clinic_id = $1 AND email = $2 LIMIT 1`,
          [req.bot.clinicId, email]
        );
        p = rows[0];
      }
      return { patient: p };
    })();

    if (!patient) return res.json({ appointments: [] });
    resolvedPatientId = patient.id;
  }

  let sql = `
    SELECT
      a.id, a.scheduled_at, a.duration_mins, a.status, a.reason, a.notes,
      p.id AS patient_id, p.name AS patient_name, p.phone AS patient_phone,
      d.id AS doctor_id,  d.name AS doctor_name,  d.specialization
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN doctors  d ON d.id = a.doctor_id
    WHERE a.clinic_id = $1
  `;
  const params = [req.bot.clinicId];

  if (resolvedPatientId) { params.push(resolvedPatientId); sql += ` AND a.patient_id = $${params.length}`; }
  if (date)              { params.push(date);               sql += ` AND a.scheduled_at::date = $${params.length}`; }
  if (status)            { params.push(status);             sql += ` AND a.status = $${params.length}`; }

  sql += ` ORDER BY a.scheduled_at ASC`;

  const { rows } = await query(sql, params);
  res.json({ appointments: rows });
}

/**
 * POST /bot/appointments/schedule
 *
 * Body:
 * {
 *   patient: { name?, phone?, email?, dateOfBirth? },   ← phone or email required
 *   doctor:  { id? } | { name? } | { specialization? },
 *   scheduledAt: "ISO datetime string",
 *   durationMins?: 30,
 *   reason?: "..."
 * }
 */
async function scheduleAppointment(req, res) {
  const { patient: patientData, doctor: doctorRef, scheduledAt, durationMins = 30, reason } = req.body;

  if (!patientData)   return res.status(400).json({ error: '"patient" is required' });
  if (!scheduledAt)   return res.status(400).json({ error: '"scheduledAt" is required' });
  if (!doctorRef)     return res.status(400).json({ error: '"doctor" is required' });

  const clinicId = req.bot.clinicId;

  // Resolve doctor
  const doctor = await resolveDoctor(clinicId, doctorRef);

  // Validate scheduledAt
  const apptTime = new Date(scheduledAt);
  if (isNaN(apptTime.getTime())) {
    return res.status(400).json({ error: 'Invalid scheduledAt — use ISO 8601 format' });
  }

  // Check doctor availability conflict
  const conflict = await checkConflict(clinicId, doctor.id, scheduledAt, durationMins);
  if (conflict) {
    return res.status(409).json({
      error: 'Doctor already has an appointment at this time',
      conflict: {
        appointmentId: conflict.id,
        scheduledAt:   conflict.scheduled_at,
        durationMins:  conflict.duration_mins,
      },
    });
  }

  // Find or create patient
  const { patient, created } = await findOrCreatePatient(clinicId, patientData);

  // Fetch clinic name for the response
  const { rows: clinics } = await query(
    `SELECT name FROM clinics WHERE id = $1`, [clinicId]
  );

  // Create appointment
  const { rows } = await query(
    `INSERT INTO appointments
       (id, clinic_id, patient_id, doctor_id, scheduled_at, duration_mins, reason)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *`,
    [uuid(), clinicId, patient.id, doctor.id, apptTime.toISOString(), durationMins, reason || null]
  );

  const appointment = rows[0];

  // Audit log (bot action)
  await query(
    `INSERT INTO audit_logs (id, clinic_id, user_id, action, entity_type, entity_id, meta)
     VALUES ($1,$2,NULL,'BOT_SCHEDULE','appointment',$3,$4)`,
    [uuid(), clinicId, appointment.id,
     JSON.stringify({ patientId: patient.id, doctorId: doctor.id, via: 'bot' })]
  ).catch(() => {});

  const clinicName = clinics[0]?.name || 'Your Clinic';

  // WhatsApp notification to doctor (non-blocking)
  whatsappSvc.appointmentScheduled({
    doctorPhone:  doctor.phone,
    doctorName:   doctor.name,
    patientName:  patient.name,
    patientPhone: patient.phone,
    scheduledAt:  appointment.scheduled_at,
    durationMins: appointment.duration_mins,
    reason:       appointment.reason,
    clinicName,
  }).catch(err => console.error('[WHATSAPP] bot schedule notify:', err.message));

  const links = calendarLinks({
    id:          appointment.id,
    scheduledAt: appointment.scheduled_at,
    durationMins: appointment.duration_mins,
    patientName:  patient.name,
    doctorName:   doctor.name,
    reason:       appointment.reason,
    clinicName,
  });

  res.status(201).json({
    success:     true,
    action:      'scheduled',
    patient:     { id: patient.id, name: patient.name, phone: patient.phone, created },
    doctor:      { id: doctor.id,  name: doctor.name,  specialization: doctor.specialization },
    appointment: {
      id:           appointment.id,
      scheduledAt:  appointment.scheduled_at,
      durationMins: appointment.duration_mins,
      status:       appointment.status,
      reason:       appointment.reason,
    },
    clinic:   clinicName,
    calendar: links,
  });
}

/**
 * PATCH /bot/appointments/:id/cancel
 * Body: { reason? }
 */
async function cancelAppointment(req, res) {
  const { reason } = req.body;
  const clinicId   = req.bot.clinicId;

  const { rows } = await query(
    `UPDATE appointments
     SET status = 'cancelled',
         notes  = COALESCE($1, notes),
         updated_at = NOW()
     WHERE id = $2 AND clinic_id = $3
       AND status NOT IN ('cancelled', 'completed')
     RETURNING *`,
    [reason || null, req.params.id, clinicId]
  );

  if (!rows[0]) {
    // Check if it even exists
    const { rows: exists } = await query(
      `SELECT status FROM appointments WHERE id = $1 AND clinic_id = $2`,
      [req.params.id, clinicId]
    );
    if (!exists[0])        return res.status(404).json({ error: 'Appointment not found' });
    if (exists[0].status === 'cancelled') return res.status(409).json({ error: 'Appointment is already cancelled' });
    if (exists[0].status === 'completed') return res.status(409).json({ error: 'Cannot cancel a completed appointment' });
  }

  await query(
    `INSERT INTO audit_logs (id, clinic_id, user_id, action, entity_type, entity_id, meta)
     VALUES ($1,$2,NULL,'BOT_CANCEL','appointment',$3,$4)`,
    [uuid(), clinicId, req.params.id, JSON.stringify({ reason, via: 'bot' })]
  ).catch(() => {});

  // WhatsApp notification to doctor (non-blocking, fetch full context)
  query(
    `SELECT p.name AS patient_name, d.name AS doctor_name, d.phone AS doctor_phone,
            c.name AS clinic_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors  d ON d.id = a.doctor_id
     JOIN clinics  c ON c.id = a.clinic_id
     WHERE a.id = $1`,
    [req.params.id]
  ).then(({ rows: r }) => {
    if (!r[0]) return;
    whatsappSvc.appointmentCancelled({
      doctorPhone: r[0].doctor_phone,
      doctorName:  r[0].doctor_name,
      patientName: r[0].patient_name,
      scheduledAt: rows[0].scheduled_at,
      reason,
      clinicName:  r[0].clinic_name,
    }).catch(err => console.error('[WHATSAPP] bot cancel notify:', err.message));
  }).catch(() => {});

  res.json({
    success:     true,
    action:      'cancelled',
    appointment: {
      id:          rows[0].id,
      status:      rows[0].status,
      scheduledAt: rows[0].scheduled_at,
      notes:       rows[0].notes,
    },
  });
}

/**
 * PATCH /bot/appointments/:id/reschedule
 * Body: { scheduledAt, durationMins? }
 */
async function rescheduleAppointment(req, res) {
  const { scheduledAt, durationMins } = req.body;
  const clinicId = req.bot.clinicId;

  if (!scheduledAt) return res.status(400).json({ error: '"scheduledAt" is required' });

  const newTime = new Date(scheduledAt);
  if (isNaN(newTime.getTime())) {
    return res.status(400).json({ error: 'Invalid scheduledAt — use ISO 8601 format' });
  }

  // Fetch current appointment
  const { rows: current } = await query(
    `SELECT * FROM appointments WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, clinicId]
  );
  if (!current[0]) return res.status(404).json({ error: 'Appointment not found' });
  if (['cancelled', 'completed'].includes(current[0].status)) {
    return res.status(409).json({ error: `Cannot reschedule a ${current[0].status} appointment` });
  }

  const newDuration = durationMins || current[0].duration_mins;

  // Conflict check (exclude this appointment itself)
  const conflict = await checkConflict(clinicId, current[0].doctor_id, scheduledAt, newDuration, req.params.id);
  if (conflict) {
    return res.status(409).json({
      error: 'Doctor already has an appointment at the new time',
      conflict: {
        appointmentId: conflict.id,
        scheduledAt:   conflict.scheduled_at,
        durationMins:  conflict.duration_mins,
      },
    });
  }

  const { rows } = await query(
    `UPDATE appointments
     SET scheduled_at  = $1,
         duration_mins = $2,
         status        = CASE WHEN status = 'no_show' THEN 'scheduled' ELSE status END,
         updated_at    = NOW()
     WHERE id = $3 AND clinic_id = $4
     RETURNING *`,
    [newTime.toISOString(), newDuration, req.params.id, clinicId]
  );

  await query(
    `INSERT INTO audit_logs (id, clinic_id, user_id, action, entity_type, entity_id, meta)
     VALUES ($1,$2,NULL,'BOT_RESCHEDULE','appointment',$3,$4)`,
    [uuid(), clinicId, req.params.id,
     JSON.stringify({ oldTime: current[0].scheduled_at, newTime: rows[0].scheduled_at, via: 'bot' })]
  ).catch(() => {});

  // WhatsApp notification to doctor (non-blocking)
  query(
    `SELECT p.name AS patient_name, d.name AS doctor_name, d.phone AS doctor_phone,
            c.name AS clinic_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors  d ON d.id = a.doctor_id
     JOIN clinics  c ON c.id = a.clinic_id
     WHERE a.id = $1`,
    [req.params.id]
  ).then(({ rows: r }) => {
    if (!r[0]) return;
    whatsappSvc.appointmentRescheduled({
      doctorPhone:     r[0].doctor_phone,
      doctorName:      r[0].doctor_name,
      patientName:     r[0].patient_name,
      oldScheduledAt:  current[0].scheduled_at,
      newScheduledAt:  rows[0].scheduled_at,
      durationMins:    rows[0].duration_mins,
      clinicName:      r[0].clinic_name,
    }).catch(err => console.error('[WHATSAPP] bot reschedule notify:', err.message));
  }).catch(() => {});

  // Calendar links for the new time
  const { rows: ctx } = await query(
    `SELECT p.name AS patient_name, d.name AS doctor_name, a.reason,
            c.name AS clinic_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors  d ON d.id = a.doctor_id
     JOIN clinics  c ON c.id = a.clinic_id
     WHERE a.id = $1`,
    [req.params.id]
  );

  const links = ctx[0] ? calendarLinks({
    id:          req.params.id,
    scheduledAt: rows[0].scheduled_at,
    durationMins: rows[0].duration_mins,
    patientName:  ctx[0].patient_name,
    doctorName:   ctx[0].doctor_name,
    reason:       ctx[0].reason,
    clinicName:   ctx[0].clinic_name,
  }) : null;

  res.json({
    success:     true,
    action:      'rescheduled',
    appointment: {
      id:                  rows[0].id,
      status:              rows[0].status,
      scheduledAt:         rows[0].scheduled_at,
      durationMins:        rows[0].duration_mins,
      previousScheduledAt: current[0].scheduled_at,
    },
    calendar: links,
  });
}

module.exports = {
  // Token management
  listTokens,
  generateToken,
  revokeToken,
  // Bot API
  listDoctors,
  lookupPatient,
  listAppointments,
  scheduleAppointment,
  cancelAppointment,
  rescheduleAppointment,
};
