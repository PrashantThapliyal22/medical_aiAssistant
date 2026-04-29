const { v4: uuid } = require('uuid');
const { query }    = require('../config/database');

// ── Auto-migrate tables on first load ────────────────────────────────────────
(async () => {
  await query(`
    ALTER TABLE doctors ADD COLUMN IF NOT EXISTS avg_appt_duration INT NOT NULL DEFAULT 30
  `).catch(() => {});

  await query(`
    CREATE TABLE IF NOT EXISTS doctor_schedules (
      id           UUID      PRIMARY KEY DEFAULT uuid_generate_v4(),
      clinic_id    UUID      NOT NULL REFERENCES clinics(id)  ON DELETE CASCADE,
      doctor_id    UUID      NOT NULL REFERENCES doctors(id)  ON DELETE CASCADE,
      day_of_week  SMALLINT  NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
      is_working   BOOLEAN   NOT NULL DEFAULT TRUE,
      start_time   TIME      NOT NULL DEFAULT '09:00',
      end_time     TIME      NOT NULL DEFAULT '17:00',
      UNIQUE (doctor_id, day_of_week)
    )
  `).catch(e => console.warn('[schedule] table init:', e.message));

  await query(`
    CREATE INDEX IF NOT EXISTS idx_schedule_doctor ON doctor_schedules(doctor_id)
  `).catch(() => {});

  await query(`
    CREATE TABLE IF NOT EXISTS doctor_blocks (
      id          UUID         PRIMARY KEY DEFAULT uuid_generate_v4(),
      clinic_id   UUID         NOT NULL REFERENCES clinics(id)  ON DELETE CASCADE,
      doctor_id   UUID         NOT NULL REFERENCES doctors(id)  ON DELETE CASCADE,
      block_date  DATE         NOT NULL,
      start_time  TIME,
      end_time    TIME,
      reason      VARCHAR(255),
      created_by  UUID         REFERENCES users(id) ON DELETE SET NULL,
      created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
    )
  `).catch(e => console.warn('[blocks] table init:', e.message));

  await query(`
    CREATE INDEX IF NOT EXISTS idx_blocks_doctor ON doctor_blocks(doctor_id, block_date)
  `).catch(() => {});
})();

// ── Helpers ──────────────────────────────────────────────────────────────────
async function assertDoctorOwnership(doctorId, clinicId) {
  const { rows } = await query(
    `SELECT id, avg_appt_duration FROM doctors WHERE id = $1 AND clinic_id = $2`,
    [doctorId, clinicId]
  );
  return rows[0] || null;
}

// ── GET /doctors/:id/schedule ────────────────────────────────────────────────
async function getSchedule(req, res) {
  const doc = await assertDoctorOwnership(req.params.id, req.user.clinicId);
  if (!doc) return res.status(404).json({ error: 'Doctor not found' });

  const { rows } = await query(
    `SELECT id, day_of_week, is_working,
            TO_CHAR(start_time, 'HH24:MI') AS start_time,
            TO_CHAR(end_time,   'HH24:MI') AS end_time
     FROM doctor_schedules
     WHERE doctor_id = $1
     ORDER BY day_of_week`,
    [req.params.id]
  );

  res.json({ schedule: rows, avgApptDuration: doc.avg_appt_duration });
}

// ── PUT /doctors/:id/schedule ────────────────────────────────────────────────
async function updateSchedule(req, res) {
  const { days, avgApptDuration } = req.body;
  const { id } = req.params;
  const { clinicId } = req.user;

  const doc = await assertDoctorOwnership(id, clinicId);
  if (!doc) return res.status(404).json({ error: 'Doctor not found' });

  if (!Array.isArray(days) || days.length === 0)
    return res.status(400).json({ error: 'days array is required' });

  for (const day of days) {
    if (day.dayOfWeek < 0 || day.dayOfWeek > 6)
      return res.status(400).json({ error: `Invalid dayOfWeek: ${day.dayOfWeek}` });

    await query(
      `INSERT INTO doctor_schedules
         (id, clinic_id, doctor_id, day_of_week, is_working, start_time, end_time)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (doctor_id, day_of_week)
       DO UPDATE SET is_working = $5, start_time = $6, end_time = $7`,
      [
        uuid(), clinicId, id,
        day.dayOfWeek,
        day.isWorking ?? true,
        day.startTime || '09:00',
        day.endTime   || '17:00',
      ]
    );
  }

  if (avgApptDuration) {
    await query(
      `UPDATE doctors SET avg_appt_duration = $1, updated_at = NOW()
       WHERE id = $2 AND clinic_id = $3`,
      [avgApptDuration, id, clinicId]
    );
  }

  const { rows } = await query(
    `SELECT id, day_of_week, is_working,
            TO_CHAR(start_time, 'HH24:MI') AS start_time,
            TO_CHAR(end_time,   'HH24:MI') AS end_time
     FROM doctor_schedules WHERE doctor_id = $1 ORDER BY day_of_week`,
    [id]
  );
  const { rows: dr } = await query(
    `SELECT avg_appt_duration FROM doctors WHERE id = $1`, [id]
  );

  res.json({ schedule: rows, avgApptDuration: dr[0]?.avg_appt_duration ?? 30 });
}

// ── GET /doctors/:id/blocks ──────────────────────────────────────────────────
async function getBlocks(req, res) {
  const { id } = req.params;
  const { from, to } = req.query;
  const { clinicId } = req.user;

  let sql = `
    SELECT id,
           TO_CHAR(block_date,  'YYYY-MM-DD') AS block_date,
           TO_CHAR(start_time, 'HH24:MI') AS start_time,
           TO_CHAR(end_time,   'HH24:MI') AS end_time,
           reason, created_at
    FROM doctor_blocks
    WHERE doctor_id = $1 AND clinic_id = $2`;
  const params = [id, clinicId];

  if (from) { params.push(from); sql += ` AND block_date >= $${params.length}`; }
  if (to)   { params.push(to);   sql += ` AND block_date <= $${params.length}`; }
  sql += ' ORDER BY block_date, start_time NULLS FIRST';

  const { rows } = await query(sql, params);
  res.json({ blocks: rows });
}

// ── POST /doctors/:id/blocks ─────────────────────────────────────────────────
async function createBlock(req, res) {
  const { id } = req.params;
  const { blockDate, startTime, endTime, reason } = req.body;
  const { clinicId, userId } = req.user;

  if (!blockDate) return res.status(400).json({ error: 'blockDate is required' });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(blockDate))
    return res.status(400).json({ error: 'blockDate must be YYYY-MM-DD' });

  const doc = await assertDoctorOwnership(id, clinicId);
  if (!doc) return res.status(404).json({ error: 'Doctor not found' });

  // ── Validate against doctor's schedule ──────────────────────────────────
  const dayOfWeek = new Date(blockDate + 'T12:00:00').getDay(); // 0=Sun … 6=Sat
  const { rows: sched } = await query(
    `SELECT is_working,
            TO_CHAR(start_time, 'HH24:MI') AS start_time,
            TO_CHAR(end_time,   'HH24:MI') AS end_time
     FROM doctor_schedules WHERE doctor_id = $1 AND day_of_week = $2`,
    [id, dayOfWeek]
  );

  if (!sched[0] || !sched[0].is_working) {
    return res.status(400).json({
      error: 'Doctor is not working on this day. Set working hours first before adding a block.',
    });
  }

  const toMins = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const shiftStart = toMins(sched[0].start_time);
  const shiftEnd   = toMins(sched[0].end_time);

  if (startTime || endTime) {
    if (!startTime || !endTime)
      return res.status(400).json({ error: 'Both startTime and endTime are required for a partial block.' });

    if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime))
      return res.status(400).json({ error: 'Time must be in HH:MM format.' });

    const blockStart = toMins(startTime);
    const blockEnd   = toMins(endTime);

    if (blockStart >= blockEnd)
      return res.status(400).json({ error: 'Start time must be before end time.' });

    if (blockStart < shiftStart || blockEnd > shiftEnd)
      return res.status(400).json({
        error: `Block time must be within working hours (${sched[0].start_time}–${sched[0].end_time}).`,
      });
  }
  // ── End validation ───────────────────────────────────────────────────────

  const { rows } = await query(
    `INSERT INTO doctor_blocks
       (id, clinic_id, doctor_id, block_date, start_time, end_time, reason, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
     RETURNING id,
               TO_CHAR(block_date,  'YYYY-MM-DD') AS block_date,
               TO_CHAR(start_time, 'HH24:MI') AS start_time,
               TO_CHAR(end_time,   'HH24:MI') AS end_time,
               reason, created_at`,
    [
      uuid(), clinicId, id,
      blockDate,
      startTime || null,
      endTime   || null,
      reason    || null,
      userId,
    ]
  );
  res.status(201).json({ block: rows[0] });
}

// ── DELETE /doctors/:id/blocks/:blockId ──────────────────────────────────────
async function deleteBlock(req, res) {
  const { id, blockId } = req.params;
  const { clinicId } = req.user;

  const { rowCount } = await query(
    `DELETE FROM doctor_blocks WHERE id = $1 AND doctor_id = $2 AND clinic_id = $3`,
    [blockId, id, clinicId]
  );
  if (!rowCount) return res.status(404).json({ error: 'Block not found' });
  res.json({ message: 'Block removed' });
}

// ── GET /doctors/:id/slots?date=YYYY-MM-DD ───────────────────────────────────
async function getSlots(req, res) {
  const { id } = req.params;
  const { date } = req.query;
  const { clinicId } = req.user;

  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    return res.status(400).json({ error: 'date query param required (YYYY-MM-DD)' });

  const doc = await assertDoctorOwnership(id, clinicId);
  if (!doc) return res.status(404).json({ error: 'Doctor not found' });

  const slotDuration = doc.avg_appt_duration || 30;

  // JS getDay(): 0=Sun, 1=Mon … 6=Sat
  const dayOfWeek = new Date(date + 'T12:00:00').getDay();

  const { rows: sched } = await query(
    `SELECT is_working,
            TO_CHAR(start_time, 'HH24:MI') AS start_time,
            TO_CHAR(end_time,   'HH24:MI') AS end_time
     FROM doctor_schedules WHERE doctor_id = $1 AND day_of_week = $2`,
    [id, dayOfWeek]
  );

  if (!sched[0] || !sched[0].is_working)
    return res.json({ slots: [], date, slotDuration, reason: 'not_working' });

  const { start_time, end_time } = sched[0];

  // Existing appointments
  const { rows: appts } = await query(
    `SELECT scheduled_at, duration_mins FROM appointments
     WHERE doctor_id = $1 AND clinic_id = $2
       AND scheduled_at::date = $3::date
       AND status NOT IN ('cancelled','no_show')`,
    [id, clinicId, date]
  );

  // Blocks for that day
  const { rows: blocks } = await query(
    `SELECT TO_CHAR(start_time, 'HH24:MI') AS start_time,
            TO_CHAR(end_time,   'HH24:MI') AS end_time
     FROM doctor_blocks WHERE doctor_id = $1 AND block_date = $2`,
    [id, date]
  );

  // Generate candidate slots
  const toMins = (hhmm) => {
    const [h, m] = hhmm.split(':').map(Number);
    return h * 60 + m;
  };
  const startM = toMins(start_time);
  const endM   = toMins(end_time);

  const candidates = [];
  for (let m = startM; m + slotDuration <= endM; m += slotDuration) {
    candidates.push({
      label: `${String(Math.floor(m / 60)).padStart(2,'0')}:${String(m % 60).padStart(2,'0')}`,
      start: m,
      end:   m + slotDuration,
    });
  }

  // Build occupied intervals
  const occupied = [];

  for (const a of appts) {
    const t = new Date(a.scheduled_at);
    const s = t.getUTCHours() * 60 + t.getUTCMinutes();
    occupied.push({ start: s, end: s + a.duration_mins });
  }

  for (const b of blocks) {
    if (!b.start_time) {
      occupied.push({ start: 0, end: 1440 }); // full day
    } else {
      occupied.push({ start: toMins(b.start_time), end: toMins(b.end_time) });
    }
  }

  const available = candidates
    .filter(s => !occupied.some(o => s.start < o.end && s.end > o.start))
    .map(s => s.label);

  res.json({
    slots: available,
    date,
    slotDuration,
    workingHours: { start: start_time, end: end_time },
  });
}

module.exports = { getSchedule, updateSchedule, getBlocks, createBlock, deleteBlock, getSlots };
