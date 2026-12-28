import api from './axios';

export const listTenants = async (params = {}) => {
  const { data } = await api.get('/saas/tenants/', { params });
  return data;
};

export const getTenant = async (id) => {
  const { data } = await api.get(`/saas/tenants/${id}/`);
  return data;
};

export const createTenant = async (payload) => {
  const { data } = await api.post('/saas/tenants/', payload);
  return data;
};

export const updateTenant = async (id, payload) => {
  const { data } = await api.patch(`/saas/tenants/${id}/`, payload);
  return data;
};

export const suspendTenant = async (id) => {
  const { data } = await api.post(`/saas/tenants/${id}/suspend/`);
  return data;
};

export const reactivateTenant = async (id) => {
  const { data } = await api.post(`/saas/tenants/${id}/reactivate/`);
  return data;
};