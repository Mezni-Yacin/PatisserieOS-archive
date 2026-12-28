import api from './axios';

// Permissions (catalogue global)
export const listPermissions = async (params = {}) => {
  const { data } = await api.get('/saas/permissions/', { params });
  return data;
};

export const getPermission = async (id) => {
  const { data } = await api.get(`/saas/permissions/${id}/`);
  return data;
};

// Roles
export const listRoles = async (params = {}) => {
  const { data } = await api.get('/saas/roles/', { params });
  return data;
};

export const getRole = async (id) => {
  const { data } = await api.get(`/saas/roles/${id}/`);
  return data;
};

export const createRole = async (payload) => {
  const { data } = await api.post('/saas/roles/', payload);
  return data;
};

export const updateRole = async (id, payload) => {
  const { data } = await api.patch(`/saas/roles/${id}/`, payload);
  return data;
};

export const deleteRole = async (id) => {
  await api.delete(`/saas/roles/${id}/`);
};

// UserRole assignments
export const listUserRoles = async (params = {}) => {
  const { data } = await api.get('/saas/user-roles/', { params });
  return data;
};

export const assignRole = async (payload) => {
  const { data } = await api.post('/saas/user-roles/', payload);
  return data;
};

export const updateUserRole = async (id, payload) => {
  const { data } = await api.patch(`/saas/user-roles/${id}/`, payload);
  return data;
};

export const unassignRole = async (id) => {
  await api.delete(`/saas/user-roles/${id}/`);
};

// UserPermissionOverride
export const listUserOverrides = async (params = {}) => {
  const { data } = await api.get('/saas/user-overrides/', { params });
  return data;
};

export const createUserOverride = async (payload) => {
  const { data } = await api.post('/saas/user-overrides/', payload);
  return data;
};

export const updateUserOverride = async (id, payload) => {
  const { data } = await api.patch(`/saas/user-overrides/${id}/`, payload);
  return data;
};

export const deleteUserOverride = async (id) => {
  await api.delete(`/saas/user-overrides/${id}/`);
};