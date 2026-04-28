import { useState } from 'react';
import { Link } from 'react-router-dom';
import { authApi } from '../../api/auth';
import Input  from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function ForgotPasswordPage() {
  const [email,   setEmail]   = useState('');
  const [busy,    setBusy]    = useState(false);
  const [sent,    setSent]    = useState(false);
  const [error,   setError]   = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await authApi.forgotPassword(email);
      setSent(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__logo">
          <div className="auth-card__logo-mark">C</div>
          <span className="auth-card__logo-text">ClinicOS</span>
        </div>

        {sent ? (
          <>
            <div style={{ textAlign: 'center', padding: '1rem 0' }}>
              <div style={{ fontSize: '2.5rem', marginBottom: '1rem' }}>📬</div>
              <h2 style={{ marginBottom: '.75rem', color: '#0f172a' }}>Check your inbox</h2>
              <p style={{ color: '#64748b', fontSize: '.9rem', lineHeight: 1.6 }}>
                If an account exists for <strong>{email}</strong>, we've sent a password reset link.
                It expires in 1 hour.
              </p>
            </div>
            <p className="auth-card__footer" style={{ marginTop: '1.5rem' }}>
              <Link to="/login">← Back to sign in</Link>
            </p>
          </>
        ) : (
          <>
            <h2>Forgot your password?</h2>
            <p style={{ color: '#64748b', fontSize: '.875rem', marginBottom: '1.25rem', marginTop: '-.75rem' }}>
              Enter your email and we'll send you a reset link.
            </p>

            <form className="auth-card__form" onSubmit={handleSubmit}>
              {error && <div className="auth-error">{error}</div>}

              <Input
                label="Email"
                type="email"
                placeholder="doctor@clinic.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
                autoFocus
              />

              <Button type="submit" loading={busy} size="lg" style={{ marginTop: '.5rem' }}>
                Send Reset Link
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
