import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import Input  from '../../components/common/Input';
import Button from '../../components/common/Button';

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate     = useNavigate();
  const [form,  setForm]  = useState({ clinicName: '', name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy,  setBusy]  = useState(false);

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await register(form.name, form.email, form.password, form.clinicName);
      navigate('/dashboard');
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

        <h2>Register your clinic</h2>

        <form className="auth-card__form" onSubmit={handleSubmit}>
          {error && <div className="auth-error">{error}</div>}

          <Input
            label="Clinic Name"
            placeholder="Sunrise Multispecialty Clinic"
            value={form.clinicName}
            onChange={set('clinicName')}
            required
            autoFocus
          />
          <Input
            label="Your Name"
            placeholder="Dr. Aman Arora"
            value={form.name}
            onChange={set('name')}
            required
          />
          <Input
            label="Email"
            type="email"
            placeholder="admin@clinic.com"
            value={form.email}
            onChange={set('email')}
            required
          />
          <Input
            label="Password"
            type="password"
            placeholder="••••••••"
            value={form.password}
            onChange={set('password')}
            required
          />

          <Button type="submit" loading={busy} size="lg" style={{ marginTop: '.5rem' }}>
            Create Clinic
          </Button>
        </form>

        <p className="auth-card__footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
