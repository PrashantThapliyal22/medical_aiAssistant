import { api } from './client';

export const settingsApi = {
  getClinic:      ()     => api.get('/settings/clinic'),
  updateClinic:   (data) => api.put('/settings/clinic', data),
  getUsers:       ()     => api.get('/settings/users'),
  inviteUser:     (data) => api.post('/settings/users', data),
  updatePassword: (data) => api.post('/settings/password', data),

  // Bot token management
  listBotTokens:    ()       => api.get('/bot/tokens'),
  generateBotToken: (name)   => api.post('/bot/tokens', { name }),
  revokeBotToken:   (id)     => api.delete(`/bot/tokens/${id}`),
};
