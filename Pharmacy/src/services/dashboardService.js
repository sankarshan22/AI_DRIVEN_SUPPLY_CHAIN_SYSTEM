import { apiClient } from './api';

export const dashboardService = {
  getSummary: async (filters = {}) => {
    const res = await apiClient.get('/dashboard/summary', { params: filters });
    return res.data;
  },

  getSalesTrend: async (filters = {}) => {
    const res = await apiClient.get('/dashboard/sales-trend', { params: filters });
    return res.data;
  },

  getStoreSales: async () => {
    const res = await apiClient.get('/dashboard/store-sales');
    return res.data;
  },

  getReports: async (filters = {}) => {
    const res = await apiClient.get('/dashboard/reports', { params: filters });
    return res.data;
  }
};
