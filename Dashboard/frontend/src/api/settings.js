import { api } from './client';

export const settingsApi = {
  getClinic:      ()     => api.get('/settings/clinic'),
  updateClinic:   (data) => api.put('/settings/clinic', data),
  getUsers:       ()         => api.get('/settings/users'),
  inviteUser:     (data)     => api.post('/settings/users', data),
  updateUser:     (id, data) => api.put(`/settings/users/${id}`, data),
  deleteUser:     (id)       => api.delete(`/settings/users/${id}`),
  updatePassword: (data) => api.post('/settings/password', data),

  // Reminder settings
  getReminders:    ()     => api.get('/settings/reminders'),
  updateReminders: (data) => api.put('/settings/reminders', data),

  // Bot token management
  listBotTokens:    ()       => api.get('/bot/tokens'),
  generateBotToken: (name)   => api.post('/bot/tokens', { name }),
  revokeBotToken:   (id)     => api.delete(`/bot/tokens/${id}`),
};
