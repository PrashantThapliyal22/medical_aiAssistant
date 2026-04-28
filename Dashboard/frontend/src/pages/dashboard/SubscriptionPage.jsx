import { useState, useEffect } from 'react';
import { api } from '../../api/client';
import Button  from '../../components/common/Button';
import './SubscriptionPage.css';

function UsageMeter({ label, used, limit }) {
  const pct    = limit === -1 ? 0 : Math.min(Math.round((used / limit) * 100), 100);
  const isOver = limit !== -1 && used >= limit;
  return (
    <div className="usage-meter">
      <div className="usage-meter__row">
        <span className="usage-meter__label">{label}</span>
        <span className={`usage-meter__count ${isOver ? 'usage-meter__count--over' : ''}`}>
          {used} / {limit === -1 ? '∞' : limit}
        </span>
      </div>
      {limit !== -1 && (
        <div className="usage-meter__track">
          <div
            className={`usage-meter__fill ${pct >= 90 ? 'usage-meter__fill--warn' : ''} ${isOver ? 'usage-meter__fill--over' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
    </div>
  );
}

function PlanCard({ name, plan, current, onUpgrade, upgrading }) {
  const isCurrent = name === current;
  const isFree    = name === 'free';
  return (
    <div className={`plan-card ${isCurrent ? 'plan-card--current' : ''}`}>
      {isCurrent && <div className="plan-card__badge">Current Plan</div>}
      <h3 className="plan-card__name">{plan.displayName}</h3>
      <div className="plan-card__price">
        {plan.price === null
          ? <span>Custom</span>
          : plan.price === 0
            ? <span>Free</span>
            : <><strong>₹{plan.price.toLocaleString('en-IN')}</strong><span>/month</span></>
        }
      </div>
      <ul className="plan-card__features">
        <li>{plan.limits.patients === -1 ? 'Unlimited' : plan.limits.patients} patients</li>
        <li>{plan.limits.doctors  === -1 ? 'Unlimited' : plan.limits.doctors} doctors</li>
        <li>{plan.limits.users    === -1 ? 'Unlimited' : plan.limits.users} team members</li>
        <li>{plan.limits.storage_mb === -1 ? 'Unlimited storage' : `${plan.limits.storage_mb / 1024}GB storage`}</li>
        <li className={plan.features.emailNotifications ? '' : 'plan-card__feat--off'}>
          {plan.features.emailNotifications ? '✓' : '✗'} Email notifications
        </li>
        <li className={plan.features.auditLog ? '' : 'plan-card__feat--off'}>
          {plan.features.auditLog ? '✓' : '✗'} Audit log
        </li>
        <li className={plan.features.apiAccess ? '' : 'plan-card__feat--off'}>
          {plan.features.apiAccess ? '✓' : '✗'} API access
        </li>
      </ul>
      {!isCurrent && !isFree && (
        <Button
          className="plan-card__cta"
          loading={upgrading === name}
          onClick={() => onUpgrade(name)}
          variant={name === 'pro' ? 'primary' : 'secondary'}
        >
          {name === 'enterprise' ? 'Contact Us' : `Upgrade to ${plan.displayName}`}
        </Button>
      )}
    </div>
  );
}

export default function SubscriptionPage() {
  const [data,      setData]      = useState(null);
  const [loading,   setLoading]   = useState(true);
  const [upgrading, setUpgrading] = useState('');
  const [msg,       setMsg]       = useState('');

  useEffect(() => {
    api.get('/subscription')
       .then(setData)
       .finally(() => setLoading(false));
  }, []);

  const handleUpgrade = async (plan) => {
    setUpgrading(plan); setMsg('');
    try {
      const { checkoutUrl } = await api.post('/subscription/upgrade', { plan });
      setMsg(`Redirecting to payment… (URL: ${checkoutUrl})`);
      // In production: window.location.href = checkoutUrl;
    } catch (e) {
      setMsg(e.message);
    } finally {
      setUpgrading('');
    }
  };

  if (loading) return <div className="loading-state">Loading plan info…</div>;
  if (!data)   return null;

  const trialDays = data.trialEndsAt
    ? Math.max(0, Math.ceil((new Date(data.trialEndsAt) - Date.now()) / 86400000))
    : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Subscription</h1>
          <p className="page-subtitle">
            {data.displayName} plan
            {data.status === 'trialing' && ` · ${trialDays} trial days remaining`}
            {data.status === 'trial_expired' && ' · Trial expired'}
            {data.status === 'past_due'     && ' · ⚠️ Payment past due'}
          </p>
        </div>
      </div>

      {data.status === 'trial_expired' && (
        <div className="sub-alert sub-alert--warn">
          ⚠️ Your free trial has expired. Upgrade to continue using ClinicOS without interruption.
        </div>
      )}
      {data.status === 'past_due' && (
        <div className="sub-alert sub-alert--error">
          ❌ Your last payment failed. Please update your payment method to avoid service interruption.
        </div>
      )}
      {msg && (
        <div className="sub-alert sub-alert--info">{msg}</div>
      )}

      {/* Usage meters */}
      <div className="card" style={{ marginBottom: '1.75rem' }}>
        <h2 className="card-title">Current Usage</h2>
        <div className="usage-grid">
          <UsageMeter label="Patients"     used={data.usage.patients}     limit={data.limits.patients} />
          <UsageMeter label="Doctors"      used={data.usage.doctors}      limit={data.limits.doctors} />
          <UsageMeter label="Team Members" used={data.usage.users}        limit={data.limits.users} />
          <UsageMeter label="Storage (MB)" used={data.usage.storage_mb}   limit={data.limits.storage_mb} />
          <UsageMeter label="Appts / Month" used={data.usage.appointments} limit={data.limits.appointments} />
        </div>
      </div>

      {/* Plan cards */}
      <h2 className="section-heading">Choose a Plan</h2>
      <div className="plans-grid">
        {Object.entries(data.allPlans).map(([name, plan]) => (
          <PlanCard
            key={name}
            name={name}
            plan={plan}
            current={data.plan}
            onUpgrade={handleUpgrade}
            upgrading={upgrading}
          />
        ))}
      </div>
    </div>
  );
}
