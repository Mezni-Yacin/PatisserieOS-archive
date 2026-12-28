import api from './axios';

export const getPlatformSummary = async () => {
  const { data } = await api.get('/platform/summary/');
  return data;
};

export const listPlatformPayments = async (params = {}) => {
  const { data } = await api.get('/platform/payments/', { params });
  return data;
};

export const createPlatformPayment = async (payload) => {
  const { data } = await api.post('/platform/payments/', payload);
  return data;
};

export const markPlatformPaymentPaid = async (id) => {
  const { data } = await api.post(`/platform/payments/${id}/mark-paid/`);
  return data;
};

export const refundPlatformPayment = async (id) => {
  const { data } = await api.post(`/platform/payments/${id}/refund/`);
  return data;
};

export const markPlatformPaymentFailed = async (id) => {
  const { data } = await api.post(`/platform/payments/${id}/mark-failed/`);
  return data;
};

export const listPlatformInvoices = async (params = {}) => {
  const { data } = await api.get('/platform/invoices/', { params });
  return data;
};

export const getTenantModules = async (tenant) => {
  const { data } = await api.get('/platform/modules/', { params: { tenant } });
  return data;
};

export const setTenantModule = async (payload) => {
  const { data } = await api.post('/platform/modules/', payload);
  return data;
};

export const resetTenantModule = async (tenant, moduleCode) => {
  const { data } = await api.delete('/platform/modules/', {
    params: { tenant, module_code: moduleCode },
  });
  return data;
};

export const getPlatformSettings = async () => {
  const { data } = await api.get('/platform/settings/');
  return data;
};

export const updatePlatformSettings = async (settings) => {
  const { data } = await api.patch('/platform/settings/', { settings });
  return data;
};

export const listAnnouncements = async (params = {}) => {
  const { data } = await api.get('/platform/announcements/', { params });
  return data;
};

export const listPublishedAnnouncements = async () => {
  const { data } = await api.get('/platform/announcements/feed/');
  return data;
};

export const createAnnouncement = async (payload) => {
  const { data } = await api.post('/platform/announcements/', payload);
  return data;
};

export const updateAnnouncement = async (id, payload) => {
  const { data } = await api.patch(`/platform/announcements/${id}/`, payload);
  return data;
};

export const publishAnnouncement = async (id) => {
  const { data } = await api.post(`/platform/announcements/${id}/publish/`);
  return data;
};

export const archiveAnnouncement = async (id) => {
  const { data } = await api.post(`/platform/announcements/${id}/archive/`);
  return data;
};

export const deleteAnnouncement = async (id) => {
  await api.delete(`/platform/announcements/${id}/`);
};

export const listSupportTickets = async (params = {}) => {
  const { data } = await api.get('/support/tickets/', { params });
  return data;
};

export const updateSupportTicket = async (id, payload) => {
  const { data } = await api.patch(`/support/tickets/${id}/`, payload);
  return data;
};

export const listTicketMessages = async (params = {}) => {
  const { data } = await api.get('/support/ticket-messages/', { params });
  return data;
};

export const createTicketMessage = async (payload) => {
  const { data } = await api.post('/support/ticket-messages/', payload);
  return data;
};

export const listAuditLogs = async (params = {}) => {
  const { data } = await api.get('/audit/audit-logs/', { params });
  return data;
};

export const getAuditSummary = async (params = {}) => {
  const { data } = await api.get('/audit/audit-logs/summary/', { params });
  return data;
};

export const listDailyMetrics = async (params = {}) => {
  const { data } = await api.get('/analytics/daily-branch-metrics/', { params });
  return data;
};

export const getGlobalMetricsSummary = async (params = {}) => {
  const { data } = await api.get(
    '/analytics/daily-branch-metrics/summary/',
    { params }
  );
  return data;
};
