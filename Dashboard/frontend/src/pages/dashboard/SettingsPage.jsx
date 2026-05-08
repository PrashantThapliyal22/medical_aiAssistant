import { useState, useEffect } from 'react';
import { useAuth }     from '../../contexts/AuthContext';
import { useToast }    from '../../contexts/ToastContext';
import { settingsApi } from '../../api/settings';
import Button          from '../../components/common/Button';
import Input           from '../../components/common/Input';
import StatusBadge     from '../../components/common/StatusBadge';
import './SettingsPage.css';

const BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

function Section({ title, description, children }) {
  return (
    <div className="settings-section card">
      <div className="settings-section__head">
        <h2 className="settings-section__title">{title}</h2>
        {description && <p className="settings-section__desc">{description}</p>}
      </div>
      {children}
    </div>
  );
}

// ── Clinic Profile ────────────────────────────────────────────────────────────
function ClinicProfile() {
  const { user } = useAuth();
  const toast    = useToast();
  const isAdmin  = user?.role === 'admin';
  const [name,  setName]  = useState('');
  const [busy,  setBusy]  = useState(false);

  useEffect(() => {
    settingsApi.getClinic().then(({ clinic }) => setName(clinic.name));
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      await settingsApi.updateClinic({ name });
      toast.showToast('Clinic name updated', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="settings-form">
      <Input label="Clinic Name" value={name} onChange={e => setName(e.target.value)} disabled={!isAdmin} required />
      {isAdmin && <Button type="submit" loading={busy} size="sm">Save Changes</Button>}
    </form>
  );
}

// ── Team Members ──────────────────────────────────────────────────────────────
function TeamUsers() {
  const { user }  = useAuth();
  const toast     = useToast();
  const isAdmin   = user?.role === 'admin';
  const [users,    setUsers]    = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [form,     setForm]     = useState({ name:'', email:'', password:'', role:'staff' });
  const [busy,     setBusy]     = useState(false);

  useEffect(() => {
    if (isAdmin) settingsApi.getUsers().then(({ users }) => setUsers(users));
  }, [isAdmin]);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { user: newUser } = await settingsApi.inviteUser(form);
      setUsers(prev => [...prev, newUser]);
      setShowForm(false);
      setForm({ name:'', email:'', password:'', role:'staff' });
      toast.showToast(`${form.name} added to team`, 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  if (!isAdmin) return <p className="settings-hint">Only admins can manage team members.</p>;

  return (
    <div>
      <div className="table-wrap">
        <table>
          <thead>
            <tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr>
          </thead>
          <tbody>
            {users.map(u => (
              <tr key={u.id}>
                <td><strong>{u.name}</strong>{u.id === user.id && <span className="you-tag"> (you)</span>}</td>
                <td>{u.email}</td>
                <td><StatusBadge value={u.role} /></td>
                <td>{new Date(u.created_at).toLocaleDateString('en-IN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showForm ? (
        <form onSubmit={invite} className="settings-form settings-form--inline">
          <Input label="Name"     value={form.name}     onChange={e => setForm(f=>({...f,name:e.target.value}))}     required />
          <Input label="Email"    value={form.email}    onChange={e => setForm(f=>({...f,email:e.target.value}))}    type="email" required />
          <Input label="Password" value={form.password} onChange={e => setForm(f=>({...f,password:e.target.value}))} type="password" required />
          <div className="input-group">
            <label className="input-label">Role</label>
            <select className="input-field" value={form.role} onChange={e => setForm(f=>({...f,role:e.target.value}))}>
              <option value="staff">Staff</option>
              <option value="doctor">Doctor</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <div style={{ display:'flex', gap:'.5rem', marginTop:'.5rem' }}>
            <Button type="submit" loading={busy} size="sm">Add Member</Button>
            <Button type="button" variant="secondary" size="sm" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </form>
      ) : (
        <Button variant="secondary" size="sm" style={{ marginTop:'1rem' }} onClick={() => setShowForm(true)}>
          + Add Team Member
        </Button>
      )}
    </div>
  );
}

// ── Change Password ───────────────────────────────────────────────────────────
function ChangePassword() {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword:'', newPassword:'', confirm:'' });
  const [busy, setBusy] = useState(false);
  const set = (f) => (e) => setForm(v => ({ ...v, [f]: e.target.value }));

  const save = async (e) => {
    e.preventDefault();
    if (form.newPassword !== form.confirm) {
      toast.showToast('New passwords do not match', 'error');
      return;
    }
    setBusy(true);
    try {
      await settingsApi.updatePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      toast.showToast('Password updated successfully', 'success');
      setForm({ currentPassword:'', newPassword:'', confirm:'' });
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="settings-form">
      <Input label="Current Password"     type="password" value={form.currentPassword} onChange={set('currentPassword')} required />
      <Input label="New Password"         type="password" value={form.newPassword}     onChange={set('newPassword')}     required />
      <Input label="Confirm New Password" type="password" value={form.confirm}         onChange={set('confirm')}         required />
      <Button type="submit" loading={busy} size="sm">Update Password</Button>
    </form>
  );
}

// ── Reminder Settings ─────────────────────────────────────────────────────────
function ReminderSettings() {
  const toast = useToast();
  const [form, setForm] = useState({ enabled: false, channel: 'whatsapp', hours_before: 24 });
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    settingsApi.getReminders().then(({ reminders }) => setForm(reminders)).catch(() => {});
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { reminders } = await settingsApi.updateReminders(form);
      setForm(reminders);
      toast.showToast('Reminder settings saved', 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="settings-form">
      <div className="reminder-toggle">
        <label className="reminder-toggle__label">
          <input
            type="checkbox"
            checked={form.enabled}
            onChange={e => setForm(f => ({ ...f, enabled: e.target.checked }))}
          />
          <span>Enable appointment reminders</span>
        </label>
        <p className="settings-hint">
          Automatically reminds patients before their appointment via the selected channel.
          Runs every 30 minutes.
        </p>
      </div>

      <div className="reminder-fields" style={{ opacity: form.enabled ? 1 : .45, pointerEvents: form.enabled ? 'auto' : 'none' }}>
        <div className="input-group">
          <label className="input-label">Channel</label>
          <select className="input-field" value={form.channel}
            onChange={e => setForm(f => ({ ...f, channel: e.target.value }))}>
            <option value="whatsapp">WhatsApp</option>
            <option value="email">Email</option>
            <option value="both">Both (WhatsApp + Email)</option>
          </select>
        </div>
        <div className="input-group">
          <label className="input-label">Send reminder how many hours before?</label>
          <select className="input-field" value={form.hours_before}
            onChange={e => setForm(f => ({ ...f, hours_before: Number(e.target.value) }))}>
            {[1, 2, 6, 12, 24, 48].map(h => (
              <option key={h} value={h}>{h === 1 ? '1 hour' : `${h} hours`}</option>
            ))}
          </select>
        </div>
      </div>

      <Button type="submit" loading={busy} size="sm">Save Reminder Settings</Button>
    </form>
  );
}

// ── Bot API Tokens ────────────────────────────────────────────────────────────
function BotApiTokens() {
  const { user }  = useAuth();
  const toast     = useToast();
  const isAdmin   = user?.role === 'admin';

  const [tokens,    setTokens]    = useState([]);
  const [loading,   setLoading]   = useState(true);
  const [newName,   setNewName]   = useState('');
  const [busy,      setBusy]      = useState(false);
  const [revealed,  setRevealed]  = useState(null); // { id, token } shown once after creation

  useEffect(() => {
    if (!isAdmin) return;
    settingsApi.listBotTokens()
      .then(({ tokens }) => setTokens(tokens))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAdmin]);

  const generate = async (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      const { token } = await settingsApi.generateBotToken(newName.trim());
      setTokens(prev => [{ ...token, token: token.token.slice(0, 8) + '••••••••••••••••' }, ...prev]);
      setRevealed({ id: token.id, token: token.token });
      setNewName('');
      toast.showToast('Token generated — copy it now!', 'warning', 8000);
    } catch (err) {
      toast.showToast(err.message, 'error');
    } finally {
      setBusy(false);
    }
  };

  const revoke = async (id, name) => {
    try {
      await settingsApi.revokeBotToken(id);
      setTokens(prev => prev.filter(t => t.id !== id));
      if (revealed?.id === id) setRevealed(null);
      toast.showToast(`Token "${name}" revoked`, 'success');
    } catch (err) {
      toast.showToast(err.message, 'error');
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text)
      .then(() => toast.showToast('Token copied to clipboard', 'success'))
      .catch(() => toast.showToast('Copy failed — select and copy manually', 'warning'));
  };

  if (!isAdmin) return <p className="settings-hint">Only admins can manage bot tokens.</p>;

  return (
    <div>
      {/* API reference */}
      <div className="bot-api-info">
        <p className="bot-api-info__label">Base URL</p>
        <code className="bot-api-info__code">{BASE_URL}/bot</code>
        <p className="bot-api-info__label" style={{ marginTop: '.75rem' }}>Authentication</p>
        <code className="bot-api-info__code">X-Bot-Token: &lt;your-token&gt;</code>
        <div className="bot-endpoints">
          {[
            ['POST',  '/bot/appointments/schedule',       'Book appointment (with patient find-or-create)'],
            ['PATCH', '/bot/appointments/:id/cancel',     'Cancel appointment'],
            ['PATCH', '/bot/appointments/:id/reschedule', 'Reschedule appointment'],
            ['GET',   '/bot/appointments?phone=&date=',   'List appointments for a patient'],
            ['POST',  '/bot/patients/lookup',             'Find patient by phone or email'],
            ['GET',   '/bot/doctors?specialization=',     'List doctors'],
          ].map(([method, path, desc]) => (
            <div key={path} className="bot-endpoint">
              <span className={`bot-endpoint__method bot-endpoint__method--${method.toLowerCase()}`}>{method}</span>
              <code className="bot-endpoint__path">{path}</code>
              <span className="bot-endpoint__desc">{desc}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Revealed token banner */}
      {revealed && (
        <div className="bot-token-reveal">
          <div className="bot-token-reveal__header">
            <span>⚠ Copy this token now — it won't be shown again</span>
            <button className="bot-token-reveal__dismiss" onClick={() => setRevealed(null)}>✕</button>
          </div>
          <div className="bot-token-reveal__token">
            <code>{revealed.token}</code>
            <Button variant="secondary" size="sm" onClick={() => copyToClipboard(revealed.token)}>
              Copy
            </Button>
          </div>
        </div>
      )}

      {/* Existing tokens */}
      {loading ? (
        <div className="loading-state" style={{ minHeight: 80 }}>Loading tokens…</div>
      ) : tokens.length === 0 ? (
        <p className="settings-hint" style={{ marginBottom: '1rem' }}>
          No tokens yet. Generate one below to connect your bot.
        </p>
      ) : (
        <div className="table-wrap" style={{ marginBottom: '1.25rem' }}>
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Token (masked)</th>
                <th>Last Used</th>
                <th>Created</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {tokens.map(t => (
                <tr key={t.id}>
                  <td><strong>{t.name}</strong></td>
                  <td><code style={{ fontSize: '.78rem', color: '#475569' }}>{t.token}</code></td>
                  <td>{t.last_used_at ? new Date(t.last_used_at).toLocaleString('en-IN') : 'Never'}</td>
                  <td>{new Date(t.created_at).toLocaleDateString('en-IN')}</td>
                  <td>
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => revoke(t.id, t.name)}
                    >
                      Revoke
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Generate form */}
      <form onSubmit={generate} className="bot-generate-form">
        <Input
          placeholder="Token name (e.g. WhatsApp Bot, Voice Bot)"
          value={newName}
          onChange={e => setNewName(e.target.value)}
          required
        />
        <Button type="submit" loading={busy} size="sm">Generate Token</Button>
      </form>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function SettingsPage() {
  const { user } = useAuth();

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Settings</h1>
          <p className="page-subtitle">Manage your clinic profile and integrations.</p>
        </div>
      </div>
      <div className="settings-stack">
        <Section title="Clinic Profile">
          <ClinicProfile />
        </Section>

        <Section title="Team Members">
          <TeamUsers />
        </Section>

        <Section title="Change Password">
          <ChangePassword />
        </Section>

        {user?.role === 'admin' && (
          <Section
            title="Appointment Reminders"
            description="Send automatic WhatsApp or email reminders to patients before their appointments."
          >
            <ReminderSettings />
          </Section>
        )}

        {user?.role === 'admin' && (
          <Section
            title="Bot API"
            description="Connect an external bot (WhatsApp, voice, etc.) to schedule, cancel, and reschedule appointments via API."
          >
            <BotApiTokens />
          </Section>
        )}
      </div>
    </div>
  );
}
