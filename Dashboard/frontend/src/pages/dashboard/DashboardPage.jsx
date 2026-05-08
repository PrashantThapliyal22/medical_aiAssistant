import { useState, useEffect } from 'react';
import { Link }                from 'react-router-dom';
import { useAuth }             from '../../contexts/AuthContext';
import { useAnalytics }        from '../../hooks/useAnalytics';
import { appointmentApi }      from '../../api/appointments';
import StatusBadge             from '../../components/common/StatusBadge';
import OnboardingBanner        from '../../components/common/OnboardingBanner';
import { SkeletonCard }        from '../../components/common/Skeleton';
import './DashboardPage.css';

function StatCard({ label, value, icon, color, sub }) {
  return (
    <div className="stat-card card">
      <div className="stat-card__icon" style={{ background: color + '18', color }}>{icon}</div>
      <div>
        <p className="stat-card__value">{value}</p>
        <p className="stat-card__label">{label}</p>
        {sub && <p className="stat-card__sub">{sub}</p>}
      </div>
    </div>
  );
}

function MiniBar({ data }) {
  if (!data?.length) return <p className="chart-empty">No revenue data yet.</p>;
  const max = Math.max(...data.map(d => d.revenue), 1);
  return (
    <div className="mini-bar">
      {data.map((d, i) => (
        <div key={i} className="mini-bar__col">
          <span className="mini-bar__val">
            {d.revenue >= 1000 ? '₹' + (d.revenue / 1000).toFixed(1) + 'k' : '₹' + d.revenue}
          </span>
          <div className="mini-bar__track">
            <div className="mini-bar__fill" style={{ height: `${Math.round((d.revenue / max) * 100)}%` }} />
          </div>
          <span className="mini-bar__label">{d.month}</span>
        </div>
      ))}
    </div>
  );
}

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

function fmtTime(iso) {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

// ── Doctor's own daily schedule ───────────────────────────────────────────────
function DoctorDashboard({ user }) {
  const [appts,   setAppts]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [date,    setDate]    = useState(new Date().toISOString().split('T')[0]);

  useEffect(() => {
    setLoading(true);
    appointmentApi.getMyAppointments(date)
      .then(({ appointments }) => setAppts(appointments))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [date]);

  const now       = new Date();
  const upcoming  = appts.filter(a => new Date(a.scheduled_at) > now && !['cancelled','no_show','completed'].includes(a.status));
  const done      = appts.filter(a => a.status === 'completed');
  const next      = upcoming[0];

  return (
    <div>
      <OnboardingBanner />
      <div className="page-header">
        <div>
          <h1 className="page-title">Good {greeting()}, Dr. {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's your schedule for today.</p>
        </div>
        <input
          type="date"
          className="input-field"
          style={{ padding: '.5rem .9rem', fontSize: '.875rem' }}
          value={date}
          onChange={e => setDate(e.target.value)}
        />
      </div>

      <div className="stats-grid">
        <StatCard label="Total Today"  icon="📅" color="#4f46e5" value={loading ? '—' : appts.length} />
        <StatCard label="Completed"    icon="✅" color="#10b981" value={loading ? '—' : done.length} />
        <StatCard label="Remaining"    icon="⏳" color="#f59e0b" value={loading ? '—' : upcoming.length} />
        {next && (
          <StatCard
            label="Next Patient"
            icon="👤"
            color="#0ea5e9"
            value={next.patient_name}
            sub={fmtTime(next.scheduled_at)}
          />
        )}
      </div>

      <div className="card">
        <h2 className="card-title">
          {new Date(date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </h2>
        {loading && <SkeletonCard lines={5} />}
        {!loading && appts.length === 0 && (
          <p className="chart-empty">No appointments scheduled for this day.</p>
        )}
        {!loading && appts.length > 0 && (
          <div className="doctor-schedule-list">
            {appts.map(a => (
              <div key={a.id} className={`doctor-schedule-item doctor-schedule-item--${a.status}`}>
                <div className="doctor-schedule-item__time">{fmtTime(a.scheduled_at)}</div>
                <div className="doctor-schedule-item__info">
                  <Link
                    to={`/dashboard/patients/${a.patient_id}`}
                    className="doctor-schedule-item__name"
                  >
                    {a.patient_name}
                  </Link>
                  {a.patient_phone && <span className="pd-sub">{a.patient_phone}</span>}
                  {a.reason && <span className="pd-sub"> · {a.reason}</span>}
                </div>
                <div className="doctor-schedule-item__right">
                  <StatusBadge value={a.status} />
                  <span className="pd-sub">{a.duration_mins} min</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Admin / Staff dashboard ───────────────────────────────────────────────────
function AdminDashboard({ user, role }) {
  const { data, loading } = useAnalytics();
  const o   = data?.overview;
  const fmt = (n) => n === undefined ? '—' : Number(n).toLocaleString('en-IN');
  const showRevenue = role === 'admin';

  return (
    <div>
      <OnboardingBanner />
      <div className="page-header">
        <div>
          <h1 className="page-title">Good {greeting()}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's what's happening at your clinic today.</p>
        </div>
      </div>

      <div className="stats-grid">
        <StatCard label="Total Patients"       icon="👤" color="#4f46e5"
          value={loading ? '—' : fmt(o?.totalPatients)} />
        <StatCard label="Today's Appointments" icon="📅" color="#0ea5e9"
          value={loading ? '—' : fmt(o?.todayAppointments)} />
        {showRevenue && (
          <StatCard label="Revenue This Month" icon="💰" color="#10b981"
            value={loading ? '—' : `₹${fmt(o?.monthRevenue)}`}
            sub={loading ? '' : `₹${fmt(o?.totalRevenue)} all time`} />
        )}
        <StatCard label="Total Appointments"   icon="🗓" color="#f59e0b"
          value={loading ? '—' : fmt(o?.totalAppointments)} />
      </div>

      <div className="dashboard-grid">
        {showRevenue && (
          <div className="card">
            <h2 className="card-title">Revenue — Last 6 Months</h2>
            {loading
              ? <SkeletonCard lines={4} />
              : <MiniBar data={data?.monthlyRevenue} />}
          </div>
        )}

        <div className="card">
          <h2 className="card-title">Appointments by Status</h2>
          {loading
            ? <SkeletonCard lines={4} />
            : !data?.appointmentsByStatus?.length
              ? <p className="chart-empty">No appointments yet.</p>
              : (
                <div className="status-breakdown">
                  {data.appointmentsByStatus.map(s => (
                    <div key={s.status} className="breakdown-row">
                      <StatusBadge value={s.status} />
                      <div className="breakdown-bar-wrap">
                        <div className="breakdown-bar"
                          style={{ width: `${Math.round((s.count / o.totalAppointments) * 100)}%` }} />
                      </div>
                      <span className="breakdown-count">{s.count}</span>
                    </div>
                  ))}
                </div>
              )
          }
        </div>

        <div className="card">
          <h2 className="card-title">Top Doctors</h2>
          {loading
            ? <SkeletonCard lines={3} />
            : !data?.topDoctors?.length
              ? <p className="chart-empty">No doctors yet.</p>
              : (
                <table className="mini-table">
                  <tbody>
                    {data.topDoctors.map((d, i) => (
                      <tr key={i}>
                        <td className="mini-table__rank">#{i + 1}</td>
                        <td>
                          <strong className="mini-table__name">{d.name}</strong>
                          <span className="mini-table__sub">{d.specialization || 'General'}</span>
                        </td>
                        <td className="mini-table__metric">{d.appointmentCount} appts</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
          }
        </div>

        <div className="card">
          <h2 className="card-title">Recent Patients</h2>
          {loading
            ? <SkeletonCard lines={3} />
            : !data?.recentPatients?.length
              ? <p className="chart-empty">No patients yet.</p>
              : (
                <table className="mini-table">
                  <tbody>
                    {data.recentPatients.map(p => (
                      <tr key={p.id}>
                        <td>
                          <strong className="mini-table__name">{p.name}</strong>
                          <span className="mini-table__sub">{p.phone || '—'}</span>
                        </td>
                        <td className="mini-table__metric" style={{ color: '#94a3b8' }}>
                          {new Date(p.created_at).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
          }
        </div>
      </div>
    </div>
  );
}

// ── Page entry point ──────────────────────────────────────────────────────────
export default function DashboardPage() {
  const { user } = useAuth();
  if (user?.role === 'doctor') return <DoctorDashboard user={user} />;
  return <AdminDashboard user={user} role={user?.role} />;
}
