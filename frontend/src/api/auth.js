import api from './axios';

export const login = async (email, password) => {
  const { data } = await api.post('/auth/login/', { email, password });
  localStorage.setItem('access_token', data.access);
  localStorage.setItem('refresh_token', data.refresh);
  localStorage.setItem('user', JSON.stringify(data.user));
  return data;
};

export const logout = () => {
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  localStorage.removeItem('user');
  localStorage.removeItem('tenant_slug');
};

export const getMe = async () => {
  const { data } = await api.get('/auth/me/');
  return data;
};

export const register = async (payload) => {
  const { data } = await api.post('/auth/register/', payload);
  return data;
};

export const requestPasswordReset = async (email) => {
  const { data } = await api.post('/auth/password-reset/', { email });
  return data;
};

export const confirmPasswordReset = async ({ uid, token, new_password }) => {
  const { data } = await api.post('/auth/password-reset/confirm/', {
    uid,
    token,
    new_password,
  });
  return data;
};

export const verifyEmail = async (token) => {
  const { data } = await api.post('/auth/verify-email/', { token });
  return data;
};

export const resendVerification = async (email) => {
  const { data } = await api.post('/auth/verify-email/resend/', { email });
  return data;
};

export const getMyTenants = async () => {
  const { data } = await api.get('/auth/my-tenants/');
  return data.tenants;
};