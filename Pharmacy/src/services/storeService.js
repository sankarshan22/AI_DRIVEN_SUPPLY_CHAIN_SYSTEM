import { apiClient } from './api';

export const storeService = {
  getStores: async () => {
    const res = await apiClient.get('/stores');
    return res.data;
  },

  getStoreById: async (id) => {
    const res = await apiClient.get(`/stores/${id}`);
    return res.data;
  },

  updateStore: async (id, data) => {
    const res = await apiClient.put(`/stores/${id}`, data);
    return res.data;
  }
};
