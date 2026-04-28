const nodemailer = require('nodemailer');

// ── Transport ────────────────────────────────────────────────────────────────
// Swap SMTP settings in .env for any provider: Gmail, SES, Mailgun, Resend, etc.
const transporter = nodemailer.createTransport({
  host:   process.env.SMTP_HOST   || 'smtp.gmail.com',
  port:   parseInt(process.env.SMTP_PORT || '587'),
  secure: process.env.SMTP_SECURE === 'true',   // true for 465, false for others
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

const FROM = process.env.SMTP_FROM || '"ClinicOS" <noreply@clinicos.app>';

// ── Verify on boot (non-fatal) ───────────────────────────────────────────────
if (process.env.SMTP_USER) {
  transporter.verify()
    .then(() => console.log('✅ SMTP connected'))
    .catch(err => console.warn('⚠️  SMTP not configured:', err.message));
}

// ── Internal send wrapper ────────────────────────────────────────────────────
async function send({ to, subject, html, text }) {
  if (!process.env.SMTP_USER) {
    // Graceful no-op when SMTP is not configured
    console.log(`[EMAIL] Would send "${subject}" → ${to}`);
    return;
  }
  return transporter.sendMail({ from: FROM, to, subject, html, text });
}

// ── Shared HTML shell ────────────────────────────────────────────────────────
function wrap(body) {
  return `
    <!DOCTYPE html>
    <html>
    <body style="margin:0;padding:0;background:#f8fafc;font-family:'Segoe UI',sans-serif">
      <div style="max-width:560px;margin:40px auto;background:#fff;border-radius:12px;
                  border:1px solid #e2e8f0;overflow:hidden">
        <div style="background:#1e1b4b;padding:20px 28px">
          <span style="color:#fff;font-size:18px;font-weight:700">
            <span style="background:#4f46e5;padding:4px 10px;border-radius:6px;margin-right:8px">C</span>
            ClinicOS
          </span>
        </div>
        <div style="padding:28px">${body}</div>
        <div style="padding:16px 28px;background:#f8fafc;border-top:1px solid #e2e8f0;
                    font-size:12px;color:#94a3b8">
          This is an automated message from ClinicOS. Please do not reply.
        </div>
      </div>
    </body>
    </html>
  `;
}

// ── Public Templates ─────────────────────────────────────────────────────────

/**
 * Appointment confirmation → patient
 */
async function appointmentConfirmed({ patientName, patientEmail, doctorName, scheduledAt, clinicName }) {
  const date = new Date(scheduledAt).toLocaleString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long',
    year: 'numeric', hour: '2-digit', minute: '2-digit',
  });

  await send({
    to: patientEmail,
    subject: `Appointment Confirmed — ${clinicName}`,
    html: wrap(`
      <h2 style="margin:0 0 16px;color:#0f172a">Your appointment is confirmed ✅</h2>
      <p style="color:#475569;margin:0 0 20px">Hi ${patientName},</p>
      <p style="color:#475569;margin:0 0 20px">
        Your appointment at <strong>${clinicName}</strong> has been scheduled.
      </p>
      <div style="background:#f8fafc;border-radius:8px;padding:16px;margin:0 0 20px">
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:6px 0;color:#64748b;width:40%">Doctor</td>
            <td style="padding:6px 0;color:#0f172a;font-weight:600">Dr. ${doctorName}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#64748b">Date & Time</td>
            <td style="padding:6px 0;color:#0f172a;font-weight:600">${date}</td>
          </tr>
        </table>
      </div>
      <p style="color:#94a3b8;font-size:13px">
        Please arrive 10 minutes early. Contact the clinic if you need to reschedule.
      </p>
    `),
  });
}

/**
 * Appointment reminder (24 hrs before) → patient
 */
async function appointmentReminder({ patientName, patientEmail, doctorName, scheduledAt, clinicName }) {
  const date = new Date(scheduledAt).toLocaleString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
  });

  await send({
    to: patientEmail,
    subject: `Reminder: Appointment tomorrow — ${clinicName}`,
    html: wrap(`
      <h2 style="margin:0 0 16px;color:#0f172a">Appointment reminder 🔔</h2>
      <p style="color:#475569;margin:0 0 16px">Hi ${patientName},</p>
      <p style="color:#475569;margin:0 0 20px">
        This is a reminder that you have an appointment <strong>tomorrow</strong>
        with Dr. ${doctorName} at ${clinicName}.
      </p>
      <div style="background:#ede9fe;border-radius:8px;padding:14px 16px;
                  color:#4f46e5;font-weight:600;font-size:15px;margin:0 0 20px">
        📅 ${date}
      </div>
      <p style="color:#94a3b8;font-size:13px">
        Need to reschedule? Please contact the clinic as soon as possible.
      </p>
    `),
  });
}

/**
 * Bill created → patient
 */
async function billCreated({ patientName, patientEmail, billNumber, total, dueDate, clinicName }) {
  const due = dueDate
    ? new Date(dueDate).toLocaleDateString('en-IN', { day:'numeric', month:'long', year:'numeric' })
    : 'Upon receipt';

  await send({
    to: patientEmail,
    subject: `Invoice ${billNumber} — ${clinicName}`,
    html: wrap(`
      <h2 style="margin:0 0 16px;color:#0f172a">Invoice from ${clinicName}</h2>
      <p style="color:#475569;margin:0 0 20px">Hi ${patientName},</p>
      <p style="color:#475569;margin:0 0 20px">
        A new invoice has been generated for your recent visit.
      </p>
      <div style="background:#f8fafc;border-radius:8px;padding:16px;margin:0 0 20px">
        <table style="width:100%;border-collapse:collapse;font-size:14px">
          <tr>
            <td style="padding:6px 0;color:#64748b">Bill Number</td>
            <td style="padding:6px 0;color:#0f172a;font-weight:600">${billNumber}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#64748b">Amount Due</td>
            <td style="padding:6px 0;color:#0f172a;font-weight:700;font-size:18px">
              ₹${Number(total).toLocaleString('en-IN')}
            </td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#64748b">Due Date</td>
            <td style="padding:6px 0;color:#0f172a;font-weight:600">${due}</td>
          </tr>
        </table>
      </div>
      <p style="color:#94a3b8;font-size:13px">
        Please contact ${clinicName} if you have any questions about this invoice.
      </p>
    `),
  });
}

/**
 * Password reset (placeholder — wire up a token flow when needed)
 */
async function passwordReset({ email, name, resetLink }) {
  await send({
    to: email,
    subject: 'Reset your ClinicOS password',
    html: wrap(`
      <h2 style="margin:0 0 16px;color:#0f172a">Password reset request</h2>
      <p style="color:#475569;margin:0 0 16px">Hi ${name},</p>
      <p style="color:#475569;margin:0 0 24px">
        We received a request to reset your password. Click the button below.
        This link expires in 1 hour.
      </p>
      <a href="${resetLink}"
         style="display:inline-block;background:#4f46e5;color:#fff;padding:12px 28px;
                border-radius:8px;text-decoration:none;font-weight:600;font-size:15px">
        Reset Password
      </a>
      <p style="color:#94a3b8;font-size:13px;margin-top:24px">
        If you didn't request this, you can safely ignore this email.
      </p>
    `),
  });
}

module.exports = { appointmentConfirmed, appointmentReminder, billCreated, passwordReset };
