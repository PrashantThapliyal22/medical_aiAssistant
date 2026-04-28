const { Router } = require('express');
const {
  getSubscription, upgrade, webhook, listPlans,
} = require('../controllers/subscription.controller');
const { authenticate, authorize } = require('../middleware/auth');

const router = Router();

// Public
router.get('/plans',   listPlans);
router.post('/webhook', webhook);   // raw body needed — see note in controller

// Authenticated
router.use(authenticate);
router.get('/',         getSubscription);
router.post('/upgrade', authorize('admin'), upgrade);

module.exports = router;
