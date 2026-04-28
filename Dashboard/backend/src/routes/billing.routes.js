const { Router }                          = require('express');
const { list, create, getById, updateStatus } = require('../controllers/billing.controller');
const { authenticate, authorize }         = require('../middleware/auth');
const { requireActiveSubscription }       = require('../middleware/subscriptionGuard');

const router = Router();
router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/',              list);
router.post('/',             authorize('admin', 'staff'), create);
router.get('/:id',           getById);
router.patch('/:id/status',  authorize('admin', 'staff'), updateStatus);

module.exports = router;
