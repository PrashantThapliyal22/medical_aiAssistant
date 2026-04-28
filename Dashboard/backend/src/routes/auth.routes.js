const { Router } = require('express');
const { login, register, me, forgotPassword, resetPassword } = require('../controllers/auth.controller');
const { authenticate } = require('../middleware/auth');

const router = Router();

router.post('/register',        register);
router.post('/login',           login);
router.get('/me',               authenticate, me);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password',  resetPassword);

module.exports = router;
