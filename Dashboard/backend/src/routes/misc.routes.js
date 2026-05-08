const { Router } = require('express');
const { overview }                           = require('../controllers/analytics.controller');
const { search }                             = require('../controllers/search.controller');
const { avatarUpload, uploadAvatarHandler,
        getMe, updateMe,
        getClinic, updateClinic, getUsers,
        inviteUser, updateUser, removeUser,
        updatePassword,
        getReminders, updateReminders }      = require('../controllers/settings.controller');
const { getOnboarding, completeOnboarding,
        updateClinicProfile }               = require('../controllers/onboarding.controller');
const audit                                 = require('../services/audit.service');
const { authenticate, authorize }           = require('../middleware/auth');
const { requireActiveSubscription }         = require('../middleware/subscriptionGuard');

const router = Router();
router.use(authenticate);
router.use(requireActiveSubscription);

// ── Analytics ────────────────────────────────────────
router.get('/analytics/overview', overview);

// ── Search ───────────────────────────────────────────
router.get('/search', search);

// ── Onboarding ───────────────────────────────────────
router.get('/onboarding',          getOnboarding);
router.post('/onboarding/complete', authorize('admin'), completeOnboarding);
router.patch('/onboarding/profile', authorize('admin'), updateClinicProfile);

// ── Audit Log ────────────────────────────────────────
router.get('/audit-logs', authorize('admin'), async (req, res) => {
  const { entity, userId, limit = 25, offset = 0 } = req.query;
  const logs = await audit.list(req.user.clinicId, {
    entity,
    userId,
    limit:  Math.min(parseInt(limit), 100),
    offset: parseInt(offset),
  });
  res.json({ logs });
});

// ── Settings ─────────────────────────────────────────
router.get('/settings/me',         getMe);
router.put('/settings/me',         updateMe);
router.post('/settings/me/avatar', (req, res, next) => {
  avatarUpload(req, res, err => err ? res.status(400).json({ error: err.message }) : next());
}, uploadAvatarHandler);
router.get('/settings/clinic',     getClinic);
router.put('/settings/clinic',     authorize('admin'), updateClinic);
router.get('/settings/users',      authorize('admin'), getUsers);
router.post('/settings/users',     authorize('admin'), inviteUser);
router.put('/settings/users/:id',  authorize('admin'), updateUser);
router.delete('/settings/users/:id', authorize('admin'), removeUser);
router.post('/settings/password',  updatePassword);
router.get('/settings/reminders',  authorize('admin'), getReminders);
router.put('/settings/reminders',  authorize('admin'), updateReminders);

module.exports = router;
