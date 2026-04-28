const { Router }                        = require('express');
const { list, create, getById, update, remove } = require('../controllers/doctor.controller');
const { authenticate, authorize }       = require('../middleware/auth');
const { requireActiveSubscription }     = require('../middleware/subscriptionGuard');

const router = Router();
router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/',    list);
router.post('/',   authorize('admin'), create);
router.get('/:id', getById);
router.put('/:id', authorize('admin'), update);
router.delete('/:id', authorize('admin'), remove);

module.exports = router;
