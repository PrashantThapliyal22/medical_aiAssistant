const { Router } = require('express');
const { list, create, getById, search, update, remove } = require('../controllers/patient.controller');
const { authenticate, authorize }  = require('../middleware/auth');
const { requireActiveSubscription } = require('../middleware/subscriptionGuard');

const router = Router();

router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/',        list);
router.post('/',       authorize('admin', 'doctor', 'staff'), create);
router.get('/search',  search);
router.get('/:id',     getById);
router.put('/:id',     authorize('admin', 'doctor', 'staff'), update);
router.delete('/:id',  authorize('admin'), remove);

module.exports = router;
