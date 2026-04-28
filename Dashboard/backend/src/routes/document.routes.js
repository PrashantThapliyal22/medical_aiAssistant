const { Router } = require('express');
const {
  uploadMiddleware, uploadDocument,
  listDocuments,    deleteDocument,
} = require('../controllers/document.controller');
const { authenticate, authorize } = require('../middleware/auth');
const { requireActiveSubscription } = require('../middleware/subscriptionGuard');

const router = Router();
router.use(authenticate);
router.use(requireActiveSubscription);

// POST /api/v1/documents          — upload (multipart/form-data: file + patientId + label)
// GET  /api/v1/documents/:patientId  — list docs for a patient
// DELETE /api/v1/documents/:id    — delete a document

router.post('/',            uploadMiddleware, uploadDocument);
router.get('/:patientId',   listDocuments);
router.delete('/:id',       authorize('admin', 'doctor'), deleteDocument);

module.exports = router;
