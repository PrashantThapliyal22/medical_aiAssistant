const { Router }        = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const { botAuthenticate }         = require('../middleware/botAuth');
const {
  listTokens, generateToken, revokeToken,
  listDoctors, lookupPatient, listAppointments,
  scheduleAppointment, cancelAppointment, rescheduleAppointment,
} = require('../controllers/bot.controller');

const router = Router();

// ── Token management — JWT auth, admin only ──────────────────────────────────
// These are called by the clinic's own Settings UI (not by the bot).
router.get   ('/tokens',     authenticate, authorize('admin'), listTokens);
router.post  ('/tokens',     authenticate, authorize('admin'), generateToken);
router.delete('/tokens/:id', authenticate, authorize('admin'), revokeToken);

// ── Bot API — X-Bot-Token auth ───────────────────────────────────────────────
// These are called by the bot / external system.

router.get  ('/doctors',                   botAuthenticate, listDoctors);
router.post ('/patients/lookup',           botAuthenticate, lookupPatient);
router.get  ('/appointments',              botAuthenticate, listAppointments);
router.post ('/appointments/schedule',     botAuthenticate, scheduleAppointment);
router.patch('/appointments/:id/cancel',   botAuthenticate, cancelAppointment);
router.patch('/appointments/:id/reschedule', botAuthenticate, rescheduleAppointment);

module.exports = router;
