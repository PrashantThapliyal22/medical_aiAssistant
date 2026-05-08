const { Router } = require('express');
const { list, create, remove } = require('../controllers/prescription.controller');
const { authenticate, authorize }           = require('../middleware/auth');
const { requireActiveSubscription }         = require('../middleware/subscriptionGuard');

const router = Router();
router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/',    list);
router.post('/',   authorize('admin', 'doctor'), create);
router.delete('/:id', authorize('admin', 'doctor'), remove);

module.exports = router;
