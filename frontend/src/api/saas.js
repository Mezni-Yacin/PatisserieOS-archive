import api from './axios';

// Plans
export const listPlans = async (params = {}) => {
  const { data } = await api.get('/saas/plans/', { params });
  return data;
};

export const getPlan = async (id) => {
  const { data } = await api.get(`/saas/plans/${id}/`);
  return data;
};

export const createPlan = async (payload) => {
  const { data } = await api.post('/saas/plans/', payload);
  return data;
};

export const updatePlan = async (id, payload) => {
  const { data } = await api.patch(`/saas/plans/${id}/`, payload);
  return data;
};

export const deletePlan = async (id) => {
  await api.delete(`/saas/plans/${id}/`);
};

// Subscriptions
export const listSubscriptions = async (params = {}) => {
  const { data } = await api.get('/saas/subscriptions/', { params });
  return data;
};

export const getSubscription = async (id) => {
  const { data } = await api.get(`/saas/subscriptions/${id}/`);
  return data;
};

export const createSubscription = async (payload) => {
  const { data } = await api.post('/saas/subscriptions/', payload);
  return data;
};

export const updateSubscription = async (id, payload) => {
  const { data } = await api.patch(`/saas/subscriptions/${id}/`, payload);
  return data;
};

export const deleteSubscription = async (id) => {
  await api.delete(`/saas/subscriptions/${id}/`);
};

export const cancelSubscription = async (id) => {
  const { data } = await api.post(`/saas/subscriptions/${id}/cancel/`);
  return data;
};

export const getMetricsSummary = async (params = {}) => {
  const { data } = await api.get('/analytics/daily-branch-metrics/summary/', { params });
  return data;
};