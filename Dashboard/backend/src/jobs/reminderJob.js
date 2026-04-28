/**
 * src/jobs/reminderJob.js
 *
 * Finds all appointments scheduled for tomorrow and sends reminder emails.
 * Designed to be called by node-cron (or any scheduler / Lambda / Cloud Scheduler).
 *
 * Usage from server.js:
 *   const { startReminderJob } = require('./jobs/reminderJob');
 *   startReminderJob();
 */
const cron   = require('node-cron');
const { query }  = require('../config/database');
const emailSvc   = require('../services/email.service');

async function sendReminders() {
  console.log(`[CRON] reminder job started at ${new Date().toISOString()}`);

  // Appointments scheduled for tomorrow, not yet cancelled/completed
  const { rows } = await query(`
    SELECT
      a.id, a.scheduled_at,
      p.name  AS patient_name,
      p.email AS patient_email,
      d.name  AS doctor_name,
      c.name  AS clinic_name
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    JOIN doctors  d ON d.id = a.doctor_id
    JOIN clinics  c ON c.id = a.clinic_id
    WHERE
      a.scheduled_at::date = CURRENT_DATE + INTERVAL '1 day'
      AND a.status IN ('scheduled', 'confirmed')
      AND p.email IS NOT NULL
  `);

  console.log(`[CRON] ${rows.length} reminders to send`);

  const results = await Promise.allSettled(
    rows.map(row =>
      emailSvc.appointmentReminder({
        patientName:  row.patient_name,
        patientEmail: row.patient_email,
        doctorName:   row.doctor_name,
        scheduledAt:  row.scheduled_at,
        clinicName:   row.clinic_name,
      })
    )
  );

  const failed = results.filter(r => r.status === 'rejected').length;
  console.log(`[CRON] sent ${results.length - failed}, failed ${failed}`);
}

/**
 * Start the cron schedule.
 * Default: every day at 09:00 (server local time).
 * Override with REMINDER_CRON env var, e.g. "0 8 * * *" for 8am.
 */
function startReminderJob() {
  const schedule = process.env.REMINDER_CRON || '0 9 * * *';
  cron.schedule(schedule, () => {
    sendReminders().catch(err =>
      console.error('[CRON] reminder job failed:', err.message)
    );
  });
  console.log(`✅ Reminder cron scheduled: ${schedule}`);
}

module.exports = { startReminderJob, sendReminders };
