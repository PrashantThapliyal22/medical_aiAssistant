import { useState, useEffect, useCallback } from 'react';
import { patientApi } from '../api/patients';

export function usePatients() {
  const [patients, setPatients] = useState([]);
  const [loading,  setLoading]  = useState(true);
  const [error,    setError]    = useState(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const { patients } = await patientApi.list();
      setPatients(patients);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  const create = useCallback(async (data) => {
    const { patient } = await patientApi.create(data);
    setPatients(prev => [patient, ...prev]);
    return patient;
  }, []);

  const update = useCallback(async (id, data) => {
    const { patient } = await patientApi.update(id, data);
    setPatients(prev => prev.map(p => p.id === id ? { ...p, ...patient } : p));
    return patient;
  }, []);

  const remove = useCallback(async (id) => {
    await patientApi.delete(id);
    setPatients(prev => prev.filter(p => p.id !== id));
  }, []);

  return { patients, loading, error, refetch: fetch, create, update, remove };
}
