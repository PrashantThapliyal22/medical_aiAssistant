import { api } from './client';

export const billingApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.fromEntries(Object.entries(params).filter(([, v]) => v))
    ).toString();
    return api.get(`/bills${qs ? '?' + qs : ''}`);
  },
  getById:      (id)         => api.get(`/bills/${id}`),
  create:       (data)       => api.post('/bills', data),
  updateStatus: (id, status) => api.patch(`/bills/${id}/status`, { status }),
};
