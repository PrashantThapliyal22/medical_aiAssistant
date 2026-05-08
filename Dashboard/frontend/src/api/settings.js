import { api } from './client';

const BASE = process.env.REACT_APP_API_URL || 'http://localhost:5000/api/v1';

export const settingsApi = {
  getMe:          ()         => api.get('/settings/me'),
  updateMe:       (data)     => api.put('/settings/me', data),
  uploadAvatar:   (file) => {
    const token = localStorage.getItem('token');
    const form  = new FormData();
    form.append('avatar', file);
    return fetch(`${BASE}/settings/me/avatar`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    }).then(async res => {
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');
      return data;
    });
  },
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
