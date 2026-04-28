import { api } from './client';

export const appointmentApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    ).toString();
    return api.get(`/appointments${qs ? '?' + qs : ''}`);
  },
  getById:      (id)                => api.get(`/appointments/${id}`),
  create:       (data)              => api.post('/appointments', data),
  updateStatus: (id, status, notes) => api.patch(`/appointments/${id}/status`, { status, notes }),
  delete:       (id)                => api.delete(`/appointments/${id}`),
};
