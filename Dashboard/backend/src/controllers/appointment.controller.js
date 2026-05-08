const { v4: uuid }    = require('uuid');
const { query }       = require('../config/database');
const emailSvc        = require('../services/email.service');
const whatsappSvc     = require('../services/whatsapp.service');
const { calendarLinks } = require('../services/calendar.service');
const audit           = require('../services/audit.service');
const subSvc          = require('../services/subscription.service');

const VALID_STATUSES = ['scheduled', 'confirmed', 'completed', 'cancelled', 'no_show'];

async function list(req, res) {
  const { date, patientId, status } = req.query;
  let { doctorId } = req.query;

  // Doctors only see their own appointments
  if (req.user.role === 'doctor') {
    const { rows: dr } = await query(
      `SELECT id FROM doctors WHERE user_id = $1 AND clinic_id = $2`,
      [req.user.userId, req.user.clinicId]
    );
    if (!dr[0]) return res.json({ appointments: [] });
    doctorId = dr[0].id;
  }

  let sql = `
    SELECT
      a.id, a.scheduled_at, a.duration_mins, a.status, a.reason, a.notes,
      p.id   AS patient_id,   p.name  AS patient_name,  p.phone AS patient_phone,
      d.id   AS doctor_id,    d.name  AS doctor_name,   d.specialization
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN doctors  d ON d.id = a.doctor_id
    WHERE a.clinic_id = $1
  `;
  const params = [req.user.clinicId];

  if (date)      { params.push(date);      sql += ` AND a.scheduled_at::date = $${params.length}`; }
  if (doctorId)  { params.push(doctorId);  sql += ` AND a.doctor_id = $${params.length}`; }
  if (patientId) { params.push(patientId); sql += ` AND a.patient_id = $${params.length}`; }
  if (status)    { params.push(status);    sql += ` AND a.status = $${params.length}`; }

  sql += ` ORDER BY a.scheduled_at ASC`;

  const { rows } = await query(sql, params);
  res.json({ appointments: rows });
}

async function create(req, res) {
  const { patientId, doctorId, scheduledAt, durationMins = 30, reason, notes } = req.body;

  if (!patientId || !doctorId || !scheduledAt) {
    return res.status(400).json({ error: 'patientId, doctorId, and scheduledAt are required' });
  }

  await subSvc.gate(req.user.clinicId, 'appointments');  // 402 if monthly limit reached

  const [{ rows: patients }, { rows: doctors }, { rows: clinics }] = await Promise.all([
    query(`SELECT id, name, email, phone FROM patients WHERE id = $1 AND clinic_id = $2`, [patientId, req.user.clinicId]),
    query(`SELECT id, name, phone         FROM doctors  WHERE id = $1 AND clinic_id = $2`, [doctorId,  req.user.clinicId]),
    query(`SELECT name FROM clinics WHERE id = $1`,                                         [req.user.clinicId]),
  ]);
  if (!patients[0]) return res.status(404).json({ error: 'Patient not found' });
  if (!doctors[0])  return res.status(404).json({ error: 'Doctor not found' });

  const { rows } = await query(
    `INSERT INTO appointments
       (id, clinic_id, patient_id, doctor_id, scheduled_at, duration_mins, reason, notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING *`,
    [uuid(), req.user.clinicId, patientId, doctorId, scheduledAt, durationMins, reason, notes]
  );
  const appt       = rows[0];
  const clinicName = clinics[0]?.name || 'Your Clinic';

  await audit.log(req, 'CREATE', 'appointment', appt.id, { patientId, doctorId });

  // Fire notifications (non-blocking)
  const notifyCtx = {
    patientName:  patients[0].name,
    patientPhone: patients[0].phone,
    doctorName:   doctors[0].name,
    doctorPhone:  doctors[0].phone,
    scheduledAt,
    durationMins,
    reason,
    clinicName,
  };

  if (patients[0].email) {
    emailSvc.appointmentConfirmed({ ...notifyCtx, patientEmail: patients[0].email })
      .catch(err => console.error('[EMAIL] appt confirm:', err.message));
  }

  whatsappSvc.appointmentScheduled(notifyCtx)
    .catch(err => console.error('[WHATSAPP] appt notify:', err.message));

  res.status(201).json({
    appointment: appt,
    calendar:    calendarLinks({
      id:          appt.id,
      scheduledAt: appt.scheduled_at,
      durationMins: appt.duration_mins,
      patientName:  patients[0].name,
      doctorName:   doctors[0].name,
      reason:       appt.reason,
      clinicName,
    }),
  });
}

async function getById(req, res) {
  const { rows } = await query(
    `SELECT a.*, p.name AS patient_name, d.name AS doctor_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors  d ON d.id = a.doctor_id
     WHERE a.id = $1 AND a.clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Appointment not found' });
  res.json({ appointment: rows[0] });
}

async function updateStatus(req, res) {
  const { status, notes } = req.body;
  if (!VALID_STATUSES.includes(status)) {
    return res.status(400).json({ error: `status must be one of: ${VALID_STATUSES.join(', ')}` });
  }

  const { rows } = await query(
    `UPDATE appointments
     SET status = $1, notes = COALESCE($2, notes), updated_at = NOW()
     WHERE id = $3 AND clinic_id = $4
     RETURNING *`,
    [status, notes, req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Appointment not found' });

  await audit.log(req, 'STATUS_CHANGE', 'appointment', req.params.id, { status });

  // Notify doctor on cancellation via WhatsApp (non-blocking)
  if (status === 'cancelled') {
    query(
      `SELECT a.scheduled_at, a.reason,
              p.name AS patient_name,
              d.name AS doctor_name, d.phone AS doctor_phone,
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
        doctorPhone:  r[0].doctor_phone,
        doctorName:   r[0].doctor_name,
        patientName:  r[0].patient_name,
        scheduledAt:  r[0].scheduled_at,
        reason:       notes || r[0].reason,
        clinicName:   r[0].clinic_name,
      }).catch(err => console.error('[WHATSAPP] cancel notify:', err.message));
    }).catch(() => {});
  }

  res.json({ appointment: rows[0] });
}

async function remove(req, res) {
  const { rowCount } = await query(
    `DELETE FROM appointments WHERE id = $1 AND clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Appointment not found' });
  await audit.log(req, 'DELETE', 'appointment', req.params.id);
  res.json({ message: 'Appointment deleted' });
}

/**
 * GET /appointments/:id/ics — download ICS file for calendar import.
 */
async function downloadICS(req, res) {
  const { rows } = await query(
    `SELECT a.id, a.scheduled_at, a.duration_mins, a.reason,
            p.name AS patient_name,
            d.name AS doctor_name,
            c.name AS clinic_name
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     JOIN doctors  d ON d.id = a.doctor_id
     JOIN clinics  c ON c.id = a.clinic_id
     WHERE a.id = $1 AND a.clinic_id = $2`,
    [req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Appointment not found' });

  const { generateICS } = require('../services/calendar.service');
  const r   = rows[0];
  const ics = generateICS({
    id:          r.id,
    scheduledAt: r.scheduled_at,
    durationMins: r.duration_mins,
    patientName:  r.patient_name,
    doctorName:   r.doctor_name,
    reason:       r.reason,
    clinicName:   r.clinic_name,
  });

  res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="appointment-${r.id.slice(0, 8)}.ics"`);
  res.send(ics);
}

async function updateNotes(req, res) {
  const { notes } = req.body;
  const { rows } = await query(
    `UPDATE appointments SET notes = $1, updated_at = NOW()
     WHERE id = $2 AND clinic_id = $3
     RETURNING id, notes`,
    [notes || null, req.params.id, req.user.clinicId]
  );
  if (!rows[0]) return res.status(404).json({ error: 'Appointment not found' });
  res.json({ appointment: rows[0] });
}

async function getMyAppointments(req, res) {
  const { rows: doctors } = await query(
    `SELECT id FROM doctors WHERE user_id = $1 AND clinic_id = $2`,
    [req.user.userId, req.user.clinicId]
  );
  if (!doctors[0]) return res.json({ appointments: [], doctorId: null });

  const { date } = req.query;
  const filterDate = date || new Date().toISOString().split('T')[0];

  const { rows } = await query(
    `SELECT a.id, a.scheduled_at, a.duration_mins, a.status, a.reason, a.notes,
            p.id AS patient_id, p.name AS patient_name, p.phone AS patient_phone,
            p.date_of_birth
     FROM appointments a
     JOIN patients p ON p.id = a.patient_id
     WHERE a.clinic_id = $1 AND a.doctor_id = $2
       AND a.scheduled_at::date = $3
     ORDER BY a.scheduled_at ASC`,
    [req.user.clinicId, doctors[0].id, filterDate]
  );
  res.json({ appointments: rows, doctorId: doctors[0].id });
}

module.exports = { list, create, getById, updateStatus, remove, downloadICS, updateNotes, getMyAppointments };
