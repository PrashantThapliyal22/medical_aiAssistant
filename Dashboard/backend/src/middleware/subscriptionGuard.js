const subSvc = require('../services/subscription.service');

/**
 * Blocks all requests when a clinic's subscription is cancelled or trial has expired.
 * Safe to skip when clinicId is absent (superadmin, bot tokens handle their own auth).
 */
async function requireActiveSubscription(req, res, next) {
  if (!req.user?.clinicId) return next();

  const sub = await subSvc.getSubscription(req.user.clinicId);

  if (sub.status === 'cancelled') {
    return res.status(402).json({
      error: 'Your subscription has been cancelled. Please renew your plan to regain access.',
      code:  'SUBSCRIPTION_CANCELLED',
    });
  }

  if (
    sub.status === 'trialing' &&
    sub.trial_ends_at &&
    new Date(sub.trial_ends_at) < new Date()
  ) {
    return res.status(402).json({
      error: 'Your free trial has expired. Please upgrade to continue using ClinicOS.',
      code:  'TRIAL_EXPIRED',
    });
  }

  next();
}

module.exports = { requireActiveSubscription };
