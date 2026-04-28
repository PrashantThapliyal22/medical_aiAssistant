/**
 * services/subscription.service.js
 *
 * Centralises plan limits and gate checks.
 * Every feature check goes through here so limits are one place to edit.
 *
 * Usage in controllers:
 *   const sub = require('../services/subscription.service');
 *   await sub.gate(clinicId, 'patients');     // throws 402 if over limit
 *   const plan = await sub.getPlan(clinicId); // { plan, status, limits, usage }
 */
const { query } = require('../config/database');

// ── Plan Definitions ─────────────────────────────────────────────────────────
const PLANS = {
  free: {
    displayName:  'Free Trial',
    price:        0,
    limits: {
      patients:     50,
      doctors:       2,
      appointments: 100,   // per month
      storage_mb:   100,
      users:         2,
    },
    features: {
      emailNotifications: false,
      auditLog:           false,
      apiAccess:          false,
      prioritySupport:    false,
    },
  },
  starter: {
    displayName: 'Starter',
    price:       999,   // ₹/month
    limits: {
      patients:     500,
      doctors:       5,
      appointments:  -1,   // unlimited
      storage_mb:   1024,
      users:         5,
    },
    features: {
      emailNotifications: true,
      auditLog:           false,
      apiAccess:          false,
      prioritySupport:    false,
    },
  },
  pro: {
    displayName: 'Pro',
    price:       2499,  // ₹/month
    limits: {
      patients:     -1,
      doctors:      -1,
      appointments: -1,
      storage_mb:   10240,
      users:        20,
    },
    features: {
      emailNotifications: true,
      auditLog:           true,
      apiAccess:          true,
      prioritySupport:    false,
    },
  },
  enterprise: {
    displayName: 'Enterprise',
    price:       null,  // custom
    limits: {
      patients:     -1,
      doctors:      -1,
      appointments: -1,
      storage_mb:   -1,
      users:        -1,
    },
    features: {
      emailNotifications: true,
      auditLog:           true,
      apiAccess:          true,
      prioritySupport:    true,
    },
  },
};

// ── Helpers ──────────────────────────────────────────────────────────────────
async function getSubscription(clinicId) {
  const { rows } = await query(
    `SELECT plan, status, trial_ends_at, current_period_end
     FROM subscriptions WHERE clinic_id = $1`,
    [clinicId]
  );
  return rows[0] || { plan: 'free', status: 'trialing' };
}

async function getUsage(clinicId) {
  const [
    { rows: [p] },
    { rows: [d] },
    { rows: [u] },
    { rows: [apptMonth] },
    { rows: [storage] },
  ] = await Promise.all([
    query(`SELECT COUNT(*) AS c FROM patients WHERE clinic_id = $1`,                              [clinicId]),
    query(`SELECT COUNT(*) AS c FROM doctors  WHERE clinic_id = $1`,                              [clinicId]),
    query(`SELECT COUNT(*) AS c FROM users    WHERE clinic_id = $1`,                              [clinicId]),
    query(`SELECT COUNT(*) AS c FROM appointments WHERE clinic_id = $1
           AND created_at >= DATE_TRUNC('month', NOW())`,                                         [clinicId]),
    query(`SELECT COALESCE(SUM(size_bytes),0) AS total FROM patient_documents WHERE clinic_id=$1`,[clinicId]),
  ]);
  return {
    patients:     parseInt(p.c),
    doctors:      parseInt(d.c),
    users:        parseInt(u.c),
    appointments: parseInt(apptMonth.c),
    storage_mb:   Math.round(parseInt(storage.total) / 1024 / 1024),
  };
}

/**
 * Get full plan status for a clinic — used by the UI subscription page.
 */
async function getPlan(clinicId) {
  const [sub, usage] = await Promise.all([
    getSubscription(clinicId),
    getUsage(clinicId),
  ]);
  const planDef = PLANS[sub.plan] || PLANS.free;
  const isTrialExpired =
    sub.status === 'trialing' && new Date(sub.trial_ends_at) < new Date();

  return {
    plan:         sub.plan,
    status:       isTrialExpired ? 'trial_expired' : sub.status,
    displayName:  planDef.displayName,
    price:        planDef.price,
    trialEndsAt:  sub.trial_ends_at,
    periodEnd:    sub.current_period_end,
    limits:       planDef.limits,
    features:     planDef.features,
    usage,
    allPlans:     PLANS,
  };
}

/**
 * Gate — throws a 402-status error if the clinic has hit a limit.
 * resource: 'patients' | 'doctors' | 'appointments' | 'users'
 */
async function gate(clinicId, resource) {
  const sub     = await getSubscription(clinicId);
  const planDef = PLANS[sub.plan] || PLANS.free;
  const limit   = planDef.limits[resource];

  if (limit === -1) return;  // unlimited

  const usage = await getUsage(clinicId);
  if ((usage[resource] || 0) >= limit) {
    const err = new Error(
      `You've reached the ${resource} limit (${limit}) on your ${planDef.displayName} plan. ` +
      `Please upgrade to add more.`
    );
    err.status = 402;
    throw err;
  }
}

module.exports = { PLANS, getPlan, gate, getSubscription, getUsage };
