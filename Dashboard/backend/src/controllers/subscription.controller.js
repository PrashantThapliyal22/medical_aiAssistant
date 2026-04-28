const { query }   = require('../config/database');
const sub         = require('../services/subscription.service');
const audit       = require('../services/audit.service');

/** GET /subscription — current plan + usage */
async function getSubscription(req, res) {
  const plan = await sub.getPlan(req.user.clinicId);
  res.json(plan);
}

/**
 * POST /subscription/upgrade
 * In production: initiate a Razorpay / Stripe checkout session.
 * For now, returns a mock checkout URL so the frontend can be wired up.
 */
async function upgrade(req, res) {
  const { plan } = req.body;
  const VALID    = ['starter', 'pro', 'enterprise'];
  if (!VALID.includes(plan)) {
    return res.status(400).json({ error: `plan must be one of: ${VALID.join(', ')}` });
  }

  // TODO: Create a real Razorpay order / Stripe session here.
  // For demo, just return a mock checkout URL.
  const checkoutUrl = `https://pay.clinicos.app/checkout?plan=${plan}&clinic=${req.user.clinicId}`;

  await audit.log(req, 'UPGRADE_REQUEST', 'subscription', req.user.clinicId, { plan });

  res.json({
    checkoutUrl,
    message: `Redirect the user to checkoutUrl to complete the ${plan} upgrade.`,
  });
}

/**
 * POST /subscription/webhook
 * Razorpay / Stripe sends events here.
 * Verify signature, then update subscription status in DB.
 *
 * To protect this endpoint, verify the HMAC signature BEFORE processing.
 * See: https://razorpay.com/docs/webhooks/
 */
async function webhook(req, res) {
  const event  = req.body;
  const secret = process.env.PAYMENT_WEBHOOK_SECRET;

  // --- Signature verification (Razorpay example) ---
  // const crypto = require('crypto');
  // const sig = req.headers['x-razorpay-signature'];
  // const expected = crypto.createHmac('sha256', secret)
  //   .update(JSON.stringify(req.body)).digest('hex');
  // if (sig !== expected) return res.status(400).json({ error: 'Invalid signature' });

  const { type, payload } = event;

  if (type === 'subscription.activated') {
    const { clinic_id, plan, period_start, period_end } = payload;
    await query(
      `UPDATE subscriptions
       SET plan = $1, status = 'active',
           current_period_start = $2, current_period_end = $3,
           updated_at = NOW()
       WHERE clinic_id = $4`,
      [plan, period_start, period_end, clinic_id]
    );
  }

  if (type === 'subscription.cancelled') {
    await query(
      `UPDATE subscriptions SET status = 'cancelled', updated_at = NOW()
       WHERE clinic_id = $1`,
      [payload.clinic_id]
    );
  }

  if (type === 'subscription.payment_failed') {
    await query(
      `UPDATE subscriptions SET status = 'past_due', updated_at = NOW()
       WHERE clinic_id = $1`,
      [payload.clinic_id]
    );
  }

  res.json({ received: true });
}

/** GET /subscription/plans — public plan comparison (no auth required) */
async function listPlans(_req, res) {
  res.json({ plans: sub.PLANS });
}

module.exports = { getSubscription, upgrade, webhook, listPlans };
