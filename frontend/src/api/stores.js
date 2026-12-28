import api from './axios';

export const listStores = async (params = {}) => {
  const { data } = await api.get('/saas/stores/', { params });
  return data;
};

export const getStore = async (id) => {
  const { data } = await api.get(`/saas/stores/${id}/`);
  return data;
};

export const createStore = async (payload) => {
  const { data } = await api.post('/saas/stores/', payload);
  return data;
};

export const updateStore = async (id, payload) => {
  const { data } = await api.patch(`/saas/stores/${id}/`, payload);
  return data;
};

export const publishStore = async (id) => {
  const { data } = await api.post(`/saas/stores/${id}/publish/`);
  return data;
};

export const unpublishStore = async (id) => {
  const { data } = await api.post(`/saas/stores/${id}/unpublish/`);
  return data;
};