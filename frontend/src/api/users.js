import api from './axios';

export const getMyProfile = async () => {
  const { data } = await api.get('/crm/users/me/');
  return data;
};

export const listUsers = async (params = {}) => {
  const { data } = await api.get('/crm/users/', { params });
  return data;
};

export const getUser = async (id) => {
  const { data } = await api.get(`/crm/users/${id}/`);
  return data;
};

export const createUser = async (payload) => {
  const { data } = await api.post('/crm/users/', payload);
  return data;
};

export const updateUser = async (id, payload) => {
  const { data } = await api.patch(`/crm/users/${id}/`, payload);
  return data;
};

export const deleteUser = async (id) => {
  await api.delete(`/crm/users/${id}/`);
};

export const changePassword = async (id, payload) => {
  const { data } = await api.post(`/crm/users/${id}/change-password/`, payload);
  return data;
};