import { useState, useEffect, useCallback } from 'react';
import { billingApi } from '../api/billing';

export function useBills(filters = {}) {
  const [bills,   setBills]   = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const { bills } = await billingApi.list(filters);
      setBills(bills);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filters)]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = useCallback(async (data) => {
    const { bill } = await billingApi.create(data);
    setBills(prev => [bill, ...prev]);
    return bill;
  }, []);

  const updateStatus = useCallback(async (id, status) => {
    const { bill } = await billingApi.updateStatus(id, status);
    setBills(prev => prev.map(b => b.id === id ? { ...b, ...bill } : b));
    return bill;
  }, []);

  return { bills, loading, error, refetch: fetch, create, updateStatus };
}
