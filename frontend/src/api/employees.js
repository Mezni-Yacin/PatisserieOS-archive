import api from './axios';

export const listEmployees = async (params = {}) => {
  const { data } = await api.get('/crm/employees/', { params });
  return data;
};

export const getEmployee = async (id) => {
  const { data } = await api.get(`/crm/employees/${id}/`);
  return data;
};

export const createEmployee = async (payload) => {
  const { data } = await api.post('/crm/employees/', payload);
  return data;
};

export const updateEmployee = async (id, payload) => {
  const { data } = await api.patch(`/crm/employees/${id}/`, payload);
  return data;
};

export const deleteEmployee = async (id) => {
  await api.delete(`/crm/employees/${id}/`);
};

export const setPosPin = async (id, pin) => {
  const { data } = await api.post(`/crm/employees/${id}/set-pin/`, { pin });
  return data;
};

export const verifyPosPin = async (id, pin) => {
  const { data } = await api.post(`/crm/employees/${id}/verify-pin/`, { pin });
  return data;
};