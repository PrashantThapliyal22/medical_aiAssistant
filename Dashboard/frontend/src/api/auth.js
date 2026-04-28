import { api } from './client';

export const authApi = {
  login:          (email, password)                    => api.post('/auth/login',           { email, password }),
  register:       (name, email, password, clinicName)  => api.post('/auth/register',        { name, email, password, clinicName }),
  me:             ()                                   => api.get('/auth/me'),
  forgotPassword: (email)                              => api.post('/auth/forgot-password', { email }),
  resetPassword:  (token, password)                    => api.post('/auth/reset-password',  { token, password }),
};
