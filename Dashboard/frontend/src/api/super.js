import { api } from './client';

export const superApi = {
  listClinics:         ()           => api.get('/super/clinics'),
  getClinic:           (id)         => api.get(`/super/clinics/${id}`),
  createClinic:        (data)       => api.post('/super/clinics', data),
  updateClinic:        (id, data)   => api.patch(`/super/clinics/${id}`, data),
  revokeSubscription:  (id)         => api.post(`/super/clinics/${id}/revoke`),
  restoreSubscription: (id, data={})=> api.post(`/super/clinics/${id}/restore`, data),
  deleteClinic:        (id)         => api.delete(`/super/clinics/${id}`),
  impersonate:         (id)         => api.post(`/super/clinics/${id}/impersonate`),
};
