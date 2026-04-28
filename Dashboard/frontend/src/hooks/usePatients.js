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

  return { patients, loading, error, refetch: fetch, create };
}
