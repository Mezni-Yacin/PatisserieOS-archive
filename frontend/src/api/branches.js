import api from './axios';

// Branches
export const listBranches = async (params = {}) => {
  const { data } = await api.get('/ops/branches/', { params });
  return data;
};

export const getBranch = async (id) => {
  const { data } = await api.get(`/ops/branches/${id}/`);
  return data;
};

export const createBranch = async (payload) => {
  const { data } = await api.post('/ops/branches/', payload);
  return data;
};

export const updateBranch = async (id, payload) => {
  const { data } = await api.patch(`/ops/branches/${id}/`, payload);
  return data;
};

export const deleteBranch = async (id) => {
  await api.delete(`/ops/branches/${id}/`);
};

// Delivery zones
export const listDeliveryZones = async (params = {}) => {
  const { data } = await api.get('/ops/delivery-zones/', { params });
  return data;
};

export const createDeliveryZone = async (payload) => {
  const { data } = await api.post('/ops/delivery-zones/', payload);
  return data;
};

export const updateDeliveryZone = async (id, payload) => {
  const { data } = await api.patch(`/ops/delivery-zones/${id}/`, payload);
  return data;
};

export const deleteDeliveryZone = async (id) => {
  await api.delete(`/ops/delivery-zones/${id}/`);
};