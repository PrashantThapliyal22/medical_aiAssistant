import { useState, useEffect, useCallback } from 'react';
import { doctorApi } from '../api/doctors';

export function useDoctors() {
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error,   setError]   = useState(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const { doctors } = await doctorApi.list();
      setDoctors(doctors);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const create = useCallback(async (data) => {
    const { doctor } = await doctorApi.create(data);
    setDoctors(prev => [...prev, doctor]);
    return doctor;
  }, []);

  const update = useCallback(async (id, data) => {
    const { doctor } = await doctorApi.update(id, data);
    setDoctors(prev => prev.map(d => d.id === id ? doctor : d));
    return doctor;
  }, []);

  const remove = useCallback(async (id) => {
    await doctorApi.delete(id);
    setDoctors(prev => prev.filter(d => d.id !== id));
  }, []);

  return { doctors, loading, error, refetch: fetch, create, update, remove };
}
