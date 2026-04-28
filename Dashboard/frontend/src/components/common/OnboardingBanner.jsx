import { useNavigate }    from 'react-router-dom';
import { useOnboarding }  from '../../hooks/useOnboarding';
import Button             from './Button';
import './OnboardingBanner.css';

const STEP_ROUTES = {
  clinic_profile:    '/dashboard/settings',
  add_doctor:        '/dashboard/doctors',
  add_patient:       '/dashboard/patients',
  first_appointment: '/dashboard/appointments',
  explore_billing:   '/dashboard/billing',
};

export default function OnboardingBanner() {
  const { data, loading, complete } = useOnboarding();
  const navigate = useNavigate();

  if (loading || !data || data.allCompleted) return null;

  const { steps, percentComplete, nextStep } = data;

  return (
    <div className="ob-banner">
      <div className="ob-banner__header">
        <div>
          <h3 className="ob-banner__title">🚀 Set up your clinic</h3>
          <p className="ob-banner__sub">
            {percentComplete}% complete —{' '}
            {nextStep ? `Next: ${nextStep.label}` : 'All done!'}
          </p>
        </div>
        <button className="ob-banner__dismiss" onClick={complete} title="Dismiss">
          ✕
        </button>
      </div>

      {/* Progress bar */}
      <div className="ob-banner__track">
        <div className="ob-banner__fill" style={{ width: `${percentComplete}%` }} />
      </div>

      {/* Steps */}
      <div className="ob-steps">
        {steps.map((step, i) => (
          <button
            key={step.key}
            className={`ob-step ${step.completed ? 'ob-step--done' : ''}`}
            onClick={() => !step.completed && navigate(STEP_ROUTES[step.key])}
            disabled={step.completed}
          >
            <span className="ob-step__check">
              {step.completed ? '✓' : i + 1}
            </span>
            <span className="ob-step__label">{step.label}</span>
          </button>
        ))}
      </div>

      {percentComplete === 100 && (
        <div style={{ textAlign: 'center', marginTop: '1rem' }}>
          <Button size="sm" onClick={complete}>Mark Setup Complete</Button>
        </div>
      )}
    </div>
  );
}
