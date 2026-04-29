import { api } from './client';

export const scheduleApi = {
  getSchedule:    (doctorId)             => api.get(`/doctors/${doctorId}/schedule`),
  updateSchedule: (doctorId, data)       => api.put(`/doctors/${doctorId}/schedule`, data),
  getSlots:       (doctorId, date)       => api.get(`/doctors/${doctorId}/slots?date=${date}`),
  getBlocks:      (doctorId, from, to)   => {
    const params = new URLSearchParams();
    if (from) params.set('from', from);
    if (to)   params.set('to', to);
    const qs = params.toString();
    return api.get(`/doctors/${doctorId}/blocks${qs ? '?' + qs : ''}`);
  },
  createBlock:    (doctorId, data)       => api.post(`/doctors/${doctorId}/blocks`, data),
  deleteBlock:    (doctorId, blockId)    => api.delete(`/doctors/${doctorId}/blocks/${blockId}`),
};
