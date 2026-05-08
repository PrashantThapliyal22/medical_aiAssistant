const { Router }                                              = require('express');
const { list, create, getById, updateStatus, remove, downloadICS, updateNotes, getMyAppointments } = require('../controllers/appointment.controller');
const { authenticate, authorize }                             = require('../middleware/auth');
const { requireActiveSubscription }                           = require('../middleware/subscriptionGuard');

const router = Router();
router.use(authenticate);
router.use(requireActiveSubscription);

router.get('/my',            getMyAppointments);
router.get('/',              list);
router.post('/',             authorize('admin', 'doctor', 'staff'), create);
router.get('/:id',           getById);
router.get('/:id/ics',       downloadICS);
router.patch('/:id/status',  authorize('admin', 'doctor', 'staff'), updateStatus);
router.patch('/:id/notes',   authorize('admin', 'doctor', 'staff'), updateNotes);
router.delete('/:id',        authorize('admin'), remove);

module.exports = router;
