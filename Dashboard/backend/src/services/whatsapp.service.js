/**
 * WhatsApp notification service via Twilio.
 *
 * Configuration (all optional — omit to disable):
 *   TWILIO_ACCOUNT_SID   = ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
 *   TWILIO_AUTH_TOKEN    = your_auth_token
 *   TWILIO_WHATSAPP_FROM = whatsapp:+14155238886   (Twilio sandbox or your approved number)
 *
 * If any of these are missing, every send is a graceful no-op (logs to console only).
 */

const SID  = process.env.TWILIO_ACCOUNT_SID;
const AUTH = process.env.TWILIO_AUTH_TOKEN;
const FROM = process.env.TWILIO_WHATSAPP_FROM;

const configured = !!(SID && AUTH && FROM);

if (configured) {
  console.log('✅ WhatsApp (Twilio) configured');
} else {
  console.log('ℹ️  WhatsApp not configured — set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, TWILIO_WHATSAPP_FROM to enable');
}

// ── Internal send ─────────────────────────────────────────────────────────────

async function send(to, body) {
  if (!to) return;

  // Normalise number to E.164 with whatsapp: prefix
  const rawNumber = to.replace(/\D/g, '');
  const e164      = rawNumber.startsWith('91') ? `+${rawNumber}` : `+91${rawNumber}`;
  const waTo      = `whatsapp:${e164}`;

  if (!configured) {
    console.log(`[WHATSAPP] Would send to ${waTo}:\n${body}`);
    return;
  }

  const url    = `https://api.twilio.com/2010-04-01/Accounts/${SID}/Messages.json`;
  const params = new URLSearchParams({ From: FROM, To: waTo, Body: body });

  const res = await fetch(url, {
    method:  'POST',
    headers: {
      'Authorization': 'Basic ' + Buffer.from(`${SID}:${AUTH}`).toString('base64'),
      'Content-Type':  'application/x-www-form-urlencoded',
    },
    body: params.toString(),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    console.error('[WHATSAPP] Send failed:', err.message || res.statusText);
  }
}

// ── Public message templates ──────────────────────────────────────────────────

function fmtDate(iso) {
  return new Date(iso).toLocaleString('en-IN', {
    weekday: 'short', day: 'numeric', month: 'short',
    year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

/**
 * Notify doctor of a new appointment.
 */
async function appointmentScheduled({ doctorPhone, doctorName, patientName, patientPhone, scheduledAt, durationMins, reason, clinicName }) {
  const msg = [
    `🏥 *New Appointment — ${clinicName}*`,
    ``,
    `👤 Patient: ${patientName}${patientPhone ? ` (${patientPhone})` : ''}`,
    `📅 When: ${fmtDate(scheduledAt)}`,
    `⏱ Duration: ${durationMins} min`,
    reason ? `📋 Reason: ${reason}` : null,
    ``,
    `Please log in to ClinicOS to view details.`,
  ].filter(l => l !== null).join('\n');

  await send(doctorPhone, msg);
}

/**
 * Notify doctor of a cancellation.
 */
async function appointmentCancelled({ doctorPhone, doctorName, patientName, scheduledAt, reason, clinicName }) {
  const msg = [
    `❌ *Appointment Cancelled — ${clinicName}*`,
    ``,
    `👤 Patient: ${patientName}`,
    `📅 Was scheduled: ${fmtDate(scheduledAt)}`,
    reason ? `📋 Reason: ${reason}` : null,
    ``,
    `This slot is now free.`,
  ].filter(l => l !== null).join('\n');

  await send(doctorPhone, msg);
}

/**
 * Notify doctor of a reschedule.
 */
async function appointmentRescheduled({ doctorPhone, doctorName, patientName, oldScheduledAt, newScheduledAt, durationMins, clinicName }) {
  const msg = [
    `🔄 *Appointment Rescheduled — ${clinicName}*`,
    ``,
    `👤 Patient: ${patientName}`,
    `📅 New time: ${fmtDate(newScheduledAt)}`,
    `⏱ Duration: ${durationMins} min`,
    `🕐 Was: ${fmtDate(oldScheduledAt)}`,
    ``,
    `Please log in to ClinicOS to confirm.`,
  ].join('\n');

  await send(doctorPhone, msg);
}

/**
 * Remind patient of an upcoming appointment.
 */
async function patientReminder({ patientPhone, patientName, doctorName, scheduledAt, durationMins, reason, clinicName }) {
  const msg = [
    `🔔 *Appointment Reminder — ${clinicName}*`,
    ``,
    `Hi ${patientName}, your appointment is coming up:`,
    ``,
    `👨‍⚕️ Dr. ${doctorName}`,
    `📅 ${fmtDate(scheduledAt)}`,
    `⏱ Duration: ${durationMins} min`,
    reason ? `📋 Reason: ${reason}` : null,
    ``,
    `Please arrive 10 minutes early. Reply CANCEL to cancel.`,
  ].filter(l => l !== null).join('\n');

  await send(patientPhone, msg);
}

module.exports = { appointmentScheduled, appointmentCancelled, appointmentRescheduled, patientReminder };
