const { query } = require('../config/database');

async function search(req, res) {
  const { q } = req.query;
  if (!q || q.trim().length < 2) {
    return res.status(400).json({ error: 'Query must be at least 2 characters' });
  }

  const { clinicId } = req.user;
  const term = `%${q.toLowerCase()}%`;

  const [{ rows: patients }, { rows: doctors }, { rows: appointments }] = await Promise.all([
    query(`
      SELECT id, name, email, phone, 'patient' AS type
      FROM patients
      WHERE clinic_id = $1
        AND (LOWER(name) LIKE $2 OR LOWER(email) LIKE $2 OR phone LIKE $2)
      LIMIT 5
    `, [clinicId, term]),

    query(`
      SELECT id, name, specialization AS subtitle, 'doctor' AS type
      FROM doctors
      WHERE clinic_id = $1 AND LOWER(name) LIKE $2
      LIMIT 5
    `, [clinicId, term]),

    query(`
      SELECT a.id, p.name, TO_CHAR(a.scheduled_at, 'DD Mon YYYY') AS subtitle, 'appointment' AS type
      FROM appointments a
      JOIN patients p ON p.id = a.patient_id
      WHERE a.clinic_id = $1 AND LOWER(p.name) LIKE $2
      LIMIT 5
    `, [clinicId, term]),
  ]);

  res.json({
    results: [...patients, ...doctors, ...appointments],
  });
}

module.exports = { search };
