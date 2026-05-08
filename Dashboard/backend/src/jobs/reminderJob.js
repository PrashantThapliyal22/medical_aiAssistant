/**
 * src/jobs/reminderJob.js
 *
 * Per-clinic configurable appointment reminders via WhatsApp or Email.
 * Config is stored in clinics.reminder_settings (JSONB):
 *   { enabled, channel: 'whatsapp'|'email'|'both', hours_before: number }
 */
const cron        = require('node-cron');
const { query }   = require('../config/database');
const emailSvc    = require('../services/email.service');
const whatsappSvc = require('../services/whatsapp.service');

// ── Auto-migrate ──────────────────────────────────────────────────────────────
;(async () => {
  await query(`
    ALTER TABLE clinics
    ADD COLUMN IF NOT EXISTS reminder_settings JSONB
    NOT NULL DEFAULT '{"enabled":false,"channel":"whatsapp","hours_before":24}'
  `);
  await query(`
    ALTER TABLE appointments
    ADD COLUMN IF NOT EXISTS reminder_sent BOOLEAN NOT NULL DEFAULT FALSE
  `);
})().catch(err => console.error('[REMINDER] migrate error:', err.message));

// ── Core logic ────────────────────────────────────────────────────────────────
async function sendReminders() {
  console.log(`[CRON] reminder job started at ${new Date().toISOString()}`);

  const { rows: clinics } = await query(
    `SELECT id, name, reminder_settings
     FROM clinics
     WHERE (reminder_settings->>'enabled')::boolean = true`
  );

  let totalSent = 0, totalFailed = 0;

  for (const clinic of clinics) {
    const { channel = 'whatsapp', hours_before = 24 } = clinic.reminder_settings;

    const { rows } = await query(
      `SELECT
         a.id, a.scheduled_at, a.duration_mins, a.reason,
         p.name  AS patient_name,
         p.email AS patient_email,
         p.phone AS patient_phone,
         d.name  AS doctor_name
       FROM appointments a
       JOIN patients p ON p.id = a.patient_id
       JOIN doctors  d ON d.id = a.doctor_id
       WHERE a.clinic_id = $1
         AND a.status        IN ('scheduled','confirmed')
         AND a.reminder_sent = FALSE
         AND a.scheduled_at  > NOW()
         AND a.scheduled_at <= NOW() + ($2 || ' hours')::interval`,
      [clinic.id, hours_before]
    );

    for (const row of rows) {
      const tasks = [];

      if ((channel === 'whatsapp' || channel === 'both') && row.patient_phone) {
        tasks.push(
          whatsappSvc.patientReminder({
            patientPhone:  row.patient_phone,
            patientName:   row.patient_name,
            doctorName:    row.doctor_name,
            scheduledAt:   row.scheduled_at,
            durationMins:  row.duration_mins,
            reason:        row.reason,
            clinicName:    clinic.name,
          })
        );
      }

      if ((channel === 'email' || channel === 'both') && row.patient_email) {
        tasks.push(
          emailSvc.appointmentReminder({
            patientName:  row.patient_name,
            patientEmail: row.patient_email,
            doctorName:   row.doctor_name,
            scheduledAt:  row.scheduled_at,
            clinicName:   clinic.name,
          })
        );
      }

      if (tasks.length === 0) continue;

      const results = await Promise.allSettled(tasks);
      const succeeded = results.filter(r => r.status === 'fulfilled').length;

      if (succeeded > 0) {
        await query(`UPDATE appointments SET reminder_sent = TRUE WHERE id = $1`, [row.id]);
        totalSent++;
      } else {
        totalFailed++;
        results
          .filter(r => r.status === 'rejected')
          .forEach(r => console.error('[REMINDER] send failed:', r.reason?.message));
      }
    }
  }

  console.log(`[CRON] reminders done — sent ${totalSent}, failed ${totalFailed}`);
}

// ── Scheduler ─────────────────────────────────────────────────────────────────
function startReminderJob() {
  // Default: every 30 minutes. Override with REMINDER_CRON env var.
  const schedule = process.env.REMINDER_CRON || '*/30 * * * *';
  cron.schedule(schedule, () => {
    sendReminders().catch(err => console.error('[CRON] reminder job failed:', err.message));
  });
  console.log(`✅ Reminder cron scheduled: ${schedule}`);
}

module.exports = { startReminderJob, sendReminders };
