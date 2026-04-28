import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { authApi } from '../../api/auth';
import Input  from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function ResetPasswordPage() {
  const [searchParams]              = useSearchParams();
  const navigate                    = useNavigate();
  const token                       = searchParams.get('token') || '';

  const [form,  setForm]  = useState({ password: '', confirm: '' });
  const [busy,  setBusy]  = useState(false);
  const [done,  setDone]  = useState(false);
  const [error, setError] = useState('');

  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.password !== form.confirm) {
      setError('Passwords do not match');
      return;
    }
    if (form.password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await authApi.resetPassword(token, form.password);
      setDone(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div className="auth-card__logo">
            <div className="auth-card__logo-mark">C</div>
            <span className="auth-card__logo-text">ClinicOS</span>
          </div>
          <div className="auth-error" style={{ marginTop: '1rem' }}>
            Invalid reset link. Please request a new one.
          </div>
          <p className="auth-card__footer" style={{ marginTop: '1.25rem' }}>
            <Link to="/forgot-password">Request new link</Link>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__logo">
          <div className="auth-card__logo-mark">C</div>
          <span className="auth-card__logo-text">ClinicOS</span>
        </div>

        {done ? (
          <>
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>✅</div>
              <h2 style={{ marginBottom: '.75rem', color: '#0f172a' }}>Password reset!</h2>
              <p style={{ color: '#64748b', fontSize: '.9rem' }}>
                Your password has been updated. You can now sign in.
              </p>
            </div>
            <Button
              size="lg"
              style={{ width: '100%', marginTop: '1.5rem' }}
              onClick={() => navigate('/login')}
            >
              Sign In
            </Button>
          </>
        ) : (
          <>
            <h2>Set a new password</h2>

            <form className="auth-card__form" onSubmit={handleSubmit}>
              {error && <div className="auth-error">{error}</div>}

              <Input
                label="New Password"
                type="password"
                placeholder="Min. 8 characters"
                value={form.password}
                onChange={set('password')}
                required
                autoFocus
              />
              <Input
                label="Confirm Password"
                type="password"
                placeholder="Re-enter your password"
                value={form.confirm}
                onChange={set('confirm')}
                required
              />

              <Button type="submit" loading={busy} size="lg" style={{ marginTop: '.5rem' }}>
                Reset Password
              </Button>
            </form>

            <p className="auth-card__footer">
              <Link to="/login">← Back to sign in</Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
