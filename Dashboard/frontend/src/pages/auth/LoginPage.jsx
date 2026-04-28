import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Input  from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function LoginPage() {
  const { login }   = useAuth();
  const navigate    = useNavigate();
  const [form,  setForm]    = useState({ email: '', password: '' });
  const [error, setError]   = useState('');
  const [busy,  setBusy]    = useState(false);

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await login(form.email, form.password);
      navigate(u.role === 'superadmin' ? '/super' : '/dashboard');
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

        <h2>Sign in to your clinic</h2>

        <form className="auth-card__form" onSubmit={handleSubmit}>
          {error && <div className="auth-error">{error}</div>}

          <Input
            label="Email"
            type="email"
            placeholder="doctor@clinic.com"
            value={form.email}
            onChange={set('email')}
            required
            autoFocus
          />
          <div>
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={set('password')}
              required
            />
            <div style={{ textAlign: 'right', marginTop: '.35rem' }}>
              <Link
                to="/forgot-password"
                style={{ fontSize: '.8rem', color: '#4f46e5', textDecoration: 'none', fontWeight: 600 }}
              >
                Forgot password?
              </Link>
            </div>
          </div>

          <Button type="submit" loading={busy} size="lg" style={{ marginTop: '.5rem' }}>
            Sign In
          </Button>
        </form>

        <p className="auth-card__footer">
          Don't have an account? <Link to="/register">Register your clinic</Link>
        </p>
      </div>
    </div>
  );
}
