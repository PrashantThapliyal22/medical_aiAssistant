const { query } = require('../config/database');
const audit     = require('../services/audit.service');

const STEPS = [
  { step: 0, key: 'clinic_profile',  label: 'Set up clinic profile' },
  { step: 1, key: 'add_doctor',      label: 'Add your first doctor' },
  { step: 2, key: 'add_patient',     label: 'Add your first patient' },
  { step: 3, key: 'first_appointment', label: 'Book your first appointment' },
  { step: 4, key: 'explore_billing', label: 'Explore billing' },
];

async function getOnboarding(req, res) {
  const { rows: [clinic] } = await query(
    `SELECT name, phone, address, timezone, logo_url,
            onboarding_completed, onboarding_step
     FROM clinics WHERE id = $1`,
    [req.user.clinicId]
  );

  // Auto-derive completed steps from real data
  const [
    { rows: [dc] },
    { rows: [pc] },
    { rows: [ac] },
    { rows: [bc] },
  ] = await Promise.all([
    query(`SELECT COUNT(*) AS c FROM doctors      WHERE clinic_id=$1`, [req.user.clinicId]),
    query(`SELECT COUNT(*) AS c FROM patients     WHERE clinic_id=$1`, [req.user.clinicId]),
    query(`SELECT COUNT(*) AS c FROM appointments WHERE clinic_id=$1`, [req.user.clinicId]),
    query(`SELECT COUNT(*) AS c FROM bills        WHERE clinic_id=$1`, [req.user.clinicId]),
  ]);

  const completed = {
    clinic_profile:    !!(clinic.phone || clinic.address),
    add_doctor:        parseInt(dc.c) > 0,
    add_patient:       parseInt(pc.c) > 0,
    first_appointment: parseInt(ac.c) > 0,
    explore_billing:   parseInt(bc.c) > 0,
  };

  const allDone    = Object.values(completed).every(Boolean);
  const nextStep   = STEPS.find(s => !completed[s.key]);
  const pctDone    = Math.round(
    (Object.values(completed).filter(Boolean).length / STEPS.length) * 100
  );

  res.json({
    steps:            STEPS.map(s => ({ ...s, completed: completed[s.key] })),
    percentComplete:  pctDone,
    allCompleted:     allDone,
    nextStep:         nextStep || null,
    clinicProfile:    clinic,
  });
}

async function completeOnboarding(req, res) {
  await query(
    `UPDATE clinics SET onboarding_completed = TRUE, updated_at = NOW() WHERE id = $1`,
    [req.user.clinicId]
  );
  await audit.log(req, 'UPDATE', 'clinic', req.user.clinicId, { onboarding: 'completed' });
  res.json({ message: 'Onboarding marked complete' });
}

async function updateClinicProfile(req, res) {
  const { phone, address, timezone, logoUrl } = req.body;
  const { rows } = await query(
    `UPDATE clinics
     SET phone      = COALESCE($1, phone),
         address    = COALESCE($2, address),
         timezone   = COALESCE($3, timezone),
         logo_url   = COALESCE($4, logo_url),
         updated_at = NOW()
     WHERE id = $5
     RETURNING name, phone, address, timezone, logo_url`,
    [phone, address, timezone, logoUrl, req.user.clinicId]
  );
  await audit.log(req, 'UPDATE', 'clinic', req.user.clinicId, { phone, address });
  res.json({ clinic: rows[0] });
}

module.exports = { getOnboarding, completeOnboarding, updateClinicProfile };
