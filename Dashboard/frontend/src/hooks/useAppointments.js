import { useState, useEffect, useCallback } from 'react';
import { appointmentApi } from '../api/appointments';

export function useAppointments(filters = {}) {
  const [appointments, setAppointments] = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true); setError(null);
      const { appointments } = await appointmentApi.list(filters);
      setAppointments(appointments);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(filters)]);

  useEffect(() => { fetch(); }, [fetch]);

  const create = useCallback(async (data) => {
    const { appointment } = await appointmentApi.create(data);
    setAppointments(prev => [appointment, ...prev]);
    return appointment;
  }, []);

  const updateStatus = useCallback(async (id, status, notes) => {
    const { appointment } = await appointmentApi.updateStatus(id, status, notes);
    setAppointments(prev => prev.map(a => a.id === id ? { ...a, ...appointment } : a));
    return appointment;
  }, []);

  return { appointments, loading, error, refetch: fetch, create, updateStatus };
}
