import { useAuth }          from '../../contexts/AuthContext';
import { useAnalytics }     from '../../hooks/useAnalytics';
import StatusBadge          from '../../components/common/StatusBadge';
import OnboardingBanner     from '../../components/common/OnboardingBanner';
import './DashboardPage.css';

function StatCard({ label, value, icon, color, sub }) {
  return (
    <div className="stat-card card">
      <div className="stat-card__icon" style={{ background: color + '18', color }}>
        {icon}
      </div>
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

export default function DashboardPage() {
  const { user }          = useAuth();
  const { data, loading } = useAnalytics();
  const o = data?.overview;
  const fmt = (n) => n === undefined ? '—' : Number(n).toLocaleString('en-IN');

  return (
    <div>
      <OnboardingBanner />
      <div className="page-header">
        <div>
          <h1 className="page-title">Good {greeting()}, {user?.name?.split(' ')[0]} 👋</h1>
          <p className="page-subtitle">Here's what's happening at your clinic today.</p>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="stats-grid">
        <StatCard label="Total Patients"       icon="👤" color="#4f46e5"
          value={loading ? '—' : fmt(o?.totalPatients)} />
        <StatCard label="Today's Appointments" icon="📅" color="#0ea5e9"
          value={loading ? '—' : fmt(o?.todayAppointments)} />
        <StatCard label="Revenue This Month"   icon="💰" color="#10b981"
          value={loading ? '—' : `₹${fmt(o?.monthRevenue)}`}
          sub={loading ? '' : `₹${fmt(o?.totalRevenue)} all time`} />
        <StatCard label="Total Appointments"   icon="🗓" color="#f59e0b"
          value={loading ? '—' : fmt(o?.totalAppointments)} />
      </div>

      <div className="dashboard-grid">
        {/* Revenue chart */}
        <div className="card">
          <h2 className="card-title">Revenue — Last 6 Months</h2>
          {loading
            ? <div className="loading-state" style={{ minHeight: 140 }}>Loading…</div>
            : <MiniBar data={data?.monthlyRevenue} />}
        </div>

        {/* Appointment status breakdown */}
        <div className="card">
          <h2 className="card-title">Appointments by Status</h2>
          {loading
            ? <div className="loading-state" style={{ minHeight: 140 }}>Loading…</div>
            : !data?.appointmentsByStatus?.length
              ? <p className="chart-empty">No appointments yet.</p>
              : <div className="status-breakdown">
                  {data.appointmentsByStatus.map(s => (
                    <div key={s.status} className="breakdown-row">
                      <StatusBadge value={s.status} />
                      <div className="breakdown-bar-wrap">
                        <div
                          className="breakdown-bar"
                          style={{ width: `${Math.round((s.count / o.totalAppointments) * 100)}%` }}
                        />
                      </div>
                      <span className="breakdown-count">{s.count}</span>
                    </div>
                  ))}
                </div>
          }
        </div>

        {/* Top doctors */}
        <div className="card">
          <h2 className="card-title">Top Doctors</h2>
          {loading
            ? <div className="loading-state" style={{ minHeight: 120 }}>Loading…</div>
            : !data?.topDoctors?.length
              ? <p className="chart-empty">No doctors yet.</p>
              : <table className="mini-table">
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
          }
        </div>

        {/* Recent patients */}
        <div className="card">
          <h2 className="card-title">Recent Patients</h2>
          {loading
            ? <div className="loading-state" style={{ minHeight: 120 }}>Loading…</div>
            : !data?.recentPatients?.length
              ? <p className="chart-empty">No patients yet.</p>
              : <table className="mini-table">
                  <tbody>
                    {data.recentPatients.map(p => (
                      <tr key={p.id}>
                        <td>
                          <strong className="mini-table__name">{p.name}</strong>
                          <span className="mini-table__sub">{p.phone || '—'}</span>
                        </td>
                        <td className="mini-table__metric" style={{ color:'#94a3b8' }}>
                          {new Date(p.created_at).toLocaleDateString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
          }
        </div>
      </div>
    </div>
  );
}
