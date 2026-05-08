import { api } from './client';

export const prescriptionApi = {
  list:   (patientId) => api.get(`/prescriptions?patientId=${patientId}`),
  create: (data)      => api.post('/prescriptions', data),
  delete: (id)        => api.delete(`/prescriptions/${id}`),
};
