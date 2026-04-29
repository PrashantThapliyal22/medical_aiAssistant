const { Router }                        = require('express');
const { list, create, getById, update, remove } = require('../controllers/doctor.controller');
const {
  getSchedule, updateSchedule,
  getBlocks, createBlock, deleteBlock,
  getSlots,
} = require('../controllers/schedule.controller');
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

// ── Schedule & availability ──────────────────────────────────────────────────
router.get('/:id/schedule',              getSchedule);
router.put('/:id/schedule',              authorize('admin'), updateSchedule);
router.get('/:id/slots',                 getSlots);
router.get('/:id/blocks',               getBlocks);
router.post('/:id/blocks',              authorize('admin'), createBlock);
router.delete('/:id/blocks/:blockId',   authorize('admin'), deleteBlock);

module.exports = router;
