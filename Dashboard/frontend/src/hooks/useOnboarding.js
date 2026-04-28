import { useState, useEffect } from 'react';
import { api } from '../api/client';

export function useOnboarding() {
  const [data,    setData]    = useState(null);
  const [loading, setLoading] = useState(true);

  const fetch = () =>
    api.get('/onboarding')
       .then(setData)
       .finally(() => setLoading(false));

  useEffect(() => { fetch(); }, []);

  const complete = async () => {
    await api.post('/onboarding/complete', {});
    setData(d => ({ ...d, allCompleted: true }));
  };

  return { data, loading, refetch: fetch, complete };
}
