const { Router }    = require('express');
const { authenticate } = require('../middleware/auth');
const {
  listClinics, getClinic, createClinic, updateClinic,
  revokeSubscription, restoreSubscription, deleteClinic,
  impersonateClinic,
} = require('../controllers/super.controller');

const router = Router();

function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'superadmin') {
    return res.status(403).json({ error: 'Superadmin access required' });
  }
  next();
}

router.use(authenticate, requireSuperAdmin);

router.get('/clinics',                  listClinics);
router.post('/clinics',                 createClinic);
router.get('/clinics/:id',              getClinic);
router.patch('/clinics/:id',            updateClinic);
router.delete('/clinics/:id',           deleteClinic);
router.post('/clinics/:id/revoke',       revokeSubscription);
router.post('/clinics/:id/restore',      restoreSubscription);
router.post('/clinics/:id/impersonate',  impersonateClinic);

module.exports = router;
