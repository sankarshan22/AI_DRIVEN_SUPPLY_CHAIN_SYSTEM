import { apiClient } from './api';

export const salesService = {
  getSales: async (filters = {}) => {
    const res = await apiClient.get('/sales', { params: filters });
    return res.data;
  },

  getSalesPage: async (filters = {}) => {
    const res = await apiClient.get('/sales', { params: filters });
    return {
      items: res.data,
      total: Number(res.headers['x-total-count'] || res.data.length)
    };
  },

  exportSales: async (filters = {}) => {
    const res = await apiClient.get('/sales/export', {
      params: filters,
      responseType: 'blob'
    });
    return res.data;
  },

  createSale: async (salePayload) => {
    const res = await apiClient.post('/sales', salePayload);
    return res.data;
  }
};
