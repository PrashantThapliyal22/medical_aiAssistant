import { useState, useEffect, useCallback } from 'react';
import { api }    from '../../api/client';
import { useAuth } from '../../contexts/AuthContext';
import './AuditPage.css';

const ACTION_COLOR = {
  CREATE:        '#10b981',
  UPDATE:        '#0ea5e9',
  DELETE:        '#ef4444',
  STATUS_CHANGE: '#f59e0b',
  UPLOAD:        '#8b5cf6',
};

const ENTITY_ICON = {
  patient:     '👤',
  appointment: '📅',
  bill:        '💳',
  doctor:      '🩺',
  document:    '📄',
  user:        '🔑',
};

function ActionPill({ action }) {
  const color = ACTION_COLOR[action] || '#94a3b8';
  return (
    <span className="action-pill" style={{ background: color + '18', color }}>
      {action.replace('_', ' ')}
    </span>
  );
}

export default function AuditPage() {
  const { user }   = useAuth();
  const isAdmin    = user?.role === 'admin';

  const [logs,    setLogs]    = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState('');
  const [filters, setFilters] = useState({ entity: '', page: 0 });
  const PAGE_SIZE = 25;

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        limit:  PAGE_SIZE,
        offset: filters.page * PAGE_SIZE,
        ...(filters.entity ? { entity: filters.entity } : {}),
      });
      const data = await api.get(`/audit-logs?${params}`);
      setLogs(data.logs);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  if (!isAdmin) {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Audit Log</h1>
        </div>
        <div className="card">
          <p style={{ color: '#94a3b8', padding: '2rem', textAlign: 'center' }}>
            Only admins can view the audit log.
          </p>
        </div>
      </div>
    );
  }

  const fmt = (iso) => new Date(iso).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  });

  return (
    <div>
      <div className="page-header">
        <div>
          <h1 className="page-title">Audit Log</h1>
          <p className="page-subtitle">Every write action performed in your clinic.</p>
        </div>
        <select
          className="input-field"
          style={{ padding: '.55rem .9rem', fontSize: '.875rem' }}
          value={filters.entity}
          onChange={e => setFilters({ entity: e.target.value, page: 0 })}
        >
          <option value="">All entities</option>
          {Object.keys(ENTITY_ICON).map(e => (
            <option key={e} value={e}>{ENTITY_ICON[e]} {e}</option>
          ))}
        </select>
      </div>

      <div className="card">
        {error && <div className="auth-error">{error}</div>}
        {loading && <div className="loading-state">Loading audit log…</div>}

        {!loading && logs.length === 0 && (
          <div className="empty-state">
            <h3>No audit entries yet</h3>
            <p>Actions like creating patients, updating appointments, and billing will appear here.</p>
          </div>
        )}

        {!loading && logs.length > 0 && (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>User</th>
                    <th>Action</th>
                    <th>Entity</th>
                    <th>Details</th>
                    <th>IP</th>
                  </tr>
                </thead>
                <tbody>
                  {logs.map(log => (
                    <tr key={log.id}>
                      <td className="audit-time">{fmt(log.created_at)}</td>
                      <td>
                        <span className="audit-user">{log.user_name || '—'}</span>
                        {log.user_email && (
                          <span className="audit-email">{log.user_email}</span>
                        )}
                      </td>
                      <td><ActionPill action={log.action} /></td>
                      <td>
                        <span className="audit-entity">
                          {ENTITY_ICON[log.entity] || '•'} {log.entity}
                        </span>
                      </td>
                      <td>
                        {log.meta ? (
                          <code className="audit-meta">
                            {JSON.stringify(log.meta).slice(0, 60)}
                            {JSON.stringify(log.meta).length > 60 ? '…' : ''}
                          </code>
                        ) : '—'}
                      </td>
                      <td className="audit-ip">{log.ip_address || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            <div className="audit-pagination">
              <button
                className="btn btn--secondary btn--sm"
                disabled={filters.page === 0}
                onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}
              >
                ← Previous
              </button>
              <span className="audit-page-label">Page {filters.page + 1}</span>
              <button
                className="btn btn--secondary btn--sm"
                disabled={logs.length < PAGE_SIZE}
                onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}
              >
                Next →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
