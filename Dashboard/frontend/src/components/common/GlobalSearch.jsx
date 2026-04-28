import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import './GlobalSearch.css';

const TYPE_ICON  = { patient: '👤', doctor: '🩺', appointment: '📅' };
const TYPE_ROUTE = { patient: '/dashboard/patients', doctor: '/dashboard/doctors', appointment: '/dashboard/appointments' };

function useDebounce(value, delay = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

export default function GlobalSearch() {
  const [query,   setQuery]   = useState('');
  const [results, setResults] = useState([]);
  const [open,    setOpen]    = useState(false);
  const [loading, setLoading] = useState(false);
  const debounced = useDebounce(query);
  const navigate  = useNavigate();
  const ref       = useRef(null);

  // Fetch results
  useEffect(() => {
    if (debounced.length < 2) { setResults([]); return; }
    setLoading(true);
    api.get(`/search?q=${encodeURIComponent(debounced)}`)
      .then(({ results }) => { setResults(results); setOpen(true); })
      .catch(() => setResults([]))
      .finally(() => setLoading(false));
  }, [debounced]);

  // Close on outside click
  useEffect(() => {
    const handler = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleSelect = useCallback((result) => {
    navigate(TYPE_ROUTE[result.type] || '/dashboard');
    setQuery('');
    setOpen(false);
  }, [navigate]);

  // Keyboard: Escape closes
  const handleKey = (e) => {
    if (e.key === 'Escape') { setOpen(false); setQuery(''); }
  };

  return (
    <div className="gsearch" ref={ref}>
      <div className="gsearch__input-wrap">
        <span className="gsearch__icon">🔍</span>
        <input
          className="gsearch__input"
          placeholder="Search patients, doctors…"
          value={query}
          onChange={e => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => results.length && setOpen(true)}
          onKeyDown={handleKey}
        />
        {loading && <span className="gsearch__spinner" />}
      </div>

      {open && results.length > 0 && (
        <div className="gsearch__dropdown">
          {results.map((r, i) => (
            <button key={i} className="gsearch__item" onClick={() => handleSelect(r)}>
              <span className="gsearch__item-icon">{TYPE_ICON[r.type]}</span>
              <span className="gsearch__item-body">
                <span className="gsearch__item-name">{r.name}</span>
                {r.subtitle && <span className="gsearch__item-sub">{r.subtitle}</span>}
              </span>
              <span className="gsearch__item-type">{r.type}</span>
            </button>
          ))}
        </div>
      )}

      {open && debounced.length >= 2 && results.length === 0 && !loading && (
        <div className="gsearch__dropdown">
          <p className="gsearch__empty">No results for "{debounced}"</p>
        </div>
      )}
    </div>
  );
}
