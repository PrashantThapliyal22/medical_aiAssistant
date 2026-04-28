import { api } from './client';

export const doctorApi = {
  list:    ()         => api.get('/doctors'),
  getById: (id)       => api.get(`/doctors/${id}`),
  create:  (data)     => api.post('/doctors', data),
  update:  (id, data) => api.put(`/doctors/${id}`, data),
  delete:  (id)       => api.delete(`/doctors/${id}`),
};
