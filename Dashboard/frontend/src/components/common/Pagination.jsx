import './Pagination.css';

function getPageNumbers(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set(
    [1, total, current, current - 1, current + 1].filter(p => p >= 1 && p <= total)
  );
  const sorted = [...set].sort((a, b) => a - b);
  const result = [];
  for (let i = 0; i < sorted.length; i++) {
    if (i > 0 && sorted[i] - sorted[i - 1] > 1) result.push('…');
    result.push(sorted[i]);
  }
  return result;
}

export default function Pagination({ total, page, pageSize, onPageChange, onPageSizeChange }) {
  const totalPages = Math.ceil(total / pageSize);
  if (total === 0) return null;

  const from = (page - 1) * pageSize + 1;
  const to   = Math.min(page * pageSize, total);
  const pages = getPageNumbers(page, totalPages);

  return (
    <div className="pagination">
      <span className="pagination__info">Showing {from}–{to} of {total}</span>

      {totalPages > 1 && (
        <div className="pagination__controls">
          <button
            className="pagination__btn"
            disabled={page === 1}
            onClick={() => onPageChange(page - 1)}
          >‹</button>

          {pages.map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="pagination__ellipsis">…</span>
            ) : (
              <button
                key={p}
                className={`pagination__btn ${p === page ? 'pagination__btn--active' : ''}`}
                onClick={() => onPageChange(p)}
              >{p}</button>
            )
          )}

          <button
            className="pagination__btn"
            disabled={page === totalPages}
            onClick={() => onPageChange(page + 1)}
          >›</button>
        </div>
      )}

      {onPageSizeChange && (
        <select
          className="pagination__size"
          value={pageSize}
          onChange={e => { onPageSizeChange(+e.target.value); onPageChange(1); }}
        >
          {[10, 20, 50].map(n => <option key={n} value={n}>{n} / page</option>)}
        </select>
      )}
    </div>
  );
}
