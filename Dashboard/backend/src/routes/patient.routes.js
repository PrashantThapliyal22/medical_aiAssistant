const { Router } = require('express');
const { list, create, getById, search } = require('../controllers/patient.controller');
const { authenticate, authorize }  = require('../middleware/auth');
const { requireActiveSubscription } = require('../middleware/subscriptionGuard');

const router = Router();

router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/',        list);
router.post('/',       authorize('admin', 'doctor'), create);
router.get('/search',  search);
router.get('/:id',     getById);

module.exports = router;
