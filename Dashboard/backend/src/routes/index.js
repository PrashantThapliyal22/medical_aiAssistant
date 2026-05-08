const { Router } = require('express');

const authRoutes        = require('./auth.routes');
const patientRoutes     = require('./patient.routes');
const doctorRoutes      = require('./doctor.routes');
const appointmentRoutes = require('./appointment.routes');
const billingRoutes     = require('./billing.routes');
const documentRoutes    = require('./document.routes');
const subscriptionRoutes = require('./subscription.routes');
const botRoutes         = require('./bot.routes');
const superRoutes       = require('./super.routes');
const prescriptionRoutes = require('./prescription.routes');
const miscRoutes         = require('./misc.routes');

const router = Router();

router.use('/auth',          authRoutes);
router.use('/patients',      patientRoutes);
router.use('/prescriptions', prescriptionRoutes);
router.use('/doctors',      doctorRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/bills',        billingRoutes);
router.use('/documents',    documentRoutes);
router.use('/subscription', subscriptionRoutes);
router.use('/bot',          botRoutes);
router.use('/super',        superRoutes);
router.use('/',             miscRoutes);   // analytics, search, settings

// 404 for unknown API paths
router.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

module.exports = router;
