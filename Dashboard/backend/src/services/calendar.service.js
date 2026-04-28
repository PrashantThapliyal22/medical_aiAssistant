/**
 * Calendar helpers — generates ICS file content and a Google Calendar quick-add URL.
 * Zero dependencies.
 */

// ── ICS helpers ───────────────────────────────────────────────────────────────

function toICSDate(iso) {
  return new Date(iso).toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

function escapeICS(str) {
  return (str || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\n/g, '\\n');
}

/**
 * Build an ICS (iCalendar) string for an appointment.
 *
 * @param {object} appt
 *   { id, scheduledAt, durationMins, patientName, doctorName, reason, clinicName }
 * @returns {string} ICS file content
 */
function generateICS({ id, scheduledAt, durationMins = 30, patientName, doctorName, reason, clinicName }) {
  const start = new Date(scheduledAt);
  const end   = new Date(start.getTime() + durationMins * 60 * 1000);
  const now   = new Date();

  const summary = `Appointment – ${patientName} with Dr. ${doctorName}`;
  const description = [
    `Patient: ${patientName}`,
    reason ? `Reason: ${reason}` : null,
    `Clinic: ${clinicName}`,
  ].filter(Boolean).join('\\n');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ClinicOS//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:appt-${id}@clinicos`,
    `DTSTAMP:${toICSDate(now.toISOString())}`,
    `DTSTART:${toICSDate(start.toISOString())}`,
    `DTEND:${toICSDate(end.toISOString())}`,
    `SUMMARY:${escapeICS(summary)}`,
    `DESCRIPTION:${escapeICS(description)}`,
    `LOCATION:${escapeICS(clinicName)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

/**
 * Build a Google Calendar quick-add URL.
 */
function googleCalendarUrl({ scheduledAt, durationMins = 30, patientName, doctorName, reason, clinicName }) {
  const start = new Date(scheduledAt);
  const end   = new Date(start.getTime() + durationMins * 60 * 1000);

  const fmt = (d) => d.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';

  const params = new URLSearchParams({
    action:   'TEMPLATE',
    text:     `Appointment – ${patientName} with Dr. ${doctorName}`,
    dates:    `${fmt(start)}/${fmt(end)}`,
    details:  [reason ? `Reason: ${reason}` : '', `Clinic: ${clinicName}`].filter(Boolean).join('\n'),
    location: clinicName || '',
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Convenience: return both links for an appointment response.
 */
function calendarLinks(appt) {
  return {
    googleCalendar: googleCalendarUrl(appt),
    icsDownload:    `/api/v1/appointments/${appt.id}/ics`,
  };
}

module.exports = { generateICS, googleCalendarUrl, calendarLinks };
