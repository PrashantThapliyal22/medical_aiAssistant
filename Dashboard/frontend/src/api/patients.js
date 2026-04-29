import { api } from './client';

export const patientApi = {
  list:   ()           => api.get('/patients'),
  search: (q)          => api.get(`/patients/search?q=${encodeURIComponent(q)}`),
  getById:(id)         => api.get(`/patients/${id}`),
  create: (data)       => api.post('/patients', data),
  update: (id, data)   => api.put(`/patients/${id}`, data),
  delete: (id)         => api.delete(`/patients/${id}`),
};
