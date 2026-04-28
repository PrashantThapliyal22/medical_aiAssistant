import { useState, useEffect, useCallback } from 'react';
import { patientApi }    from '../api/patients';
import { appointmentApi } from '../api/appointments';
import { billingApi }    from '../api/billing';
import { api }           from '../api/client';

export function usePatientDetail(id) {
  const [patient,      setPatient]      = useState(null);
  const [appointments, setAppointments] = useState([]);
  const [bills,        setBills]        = useState([]);
  const [documents,    setDocuments]    = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [error,        setError]        = useState(null);

  const loadData = useCallback(async () => {
    if (!id) return;
    try {
      setLoading(true);
      setError(null);

      const [patRes, apptRes, billRes, docRes] = await Promise.all([
        patientApi.getById(id),
        appointmentApi.list({ patientId: id }),
        billingApi.list({ patientId: id }),
        api.get(`/documents/${id}`),
      ]);

      setPatient(patRes.patient);
      setAppointments(apptRes.appointments);
      setBills(billRes.bills);
      setDocuments(docRes.documents);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const uploadDocument = useCallback(async (file, label) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('patientId', id);
    if (label) formData.append('label', label);

    const token = localStorage.getItem('token');
    const BASE  = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';
    const res   = await fetch(`${BASE}/documents`, {
      method:  'POST',
      headers: { Authorization: `Bearer ${token}` },
      body:    formData,
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Upload failed');
    setDocuments(prev => [data.document, ...prev]);
    return data.document;
  }, [id]);

  const deleteDocument = useCallback(async (docId) => {
    await api.delete(`/documents/${docId}`);
    setDocuments(prev => prev.filter(d => d.id !== docId));
  }, []);

  return {
    patient, appointments, bills, documents,
    loading, error,
    refetch: loadData,
    uploadDocument, deleteDocument,
  };
}
