import api from './axios';

export const listDeliveryZones = async (params = {}) => {
  const { data } = await api.get('/ops/delivery-zones/', { params });
  return data;
};

export const getDeliveryZone = async (id) => {
  const { data } = await api.get(`/ops/delivery-zones/${id}/`);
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