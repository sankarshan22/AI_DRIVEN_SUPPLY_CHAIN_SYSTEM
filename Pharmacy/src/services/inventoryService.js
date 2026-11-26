import { apiClient } from './api';

export const inventoryService = {
  getStoreInventory: async (storeId, filters = {}) => {
    const res = await apiClient.get(`/stores/${storeId}/inventory`, { params: filters });
    return res.data;
  },

  getNearExpiryInventory: async () => {
    const res = await apiClient.get('/near-expiry');
    return res.data;
  },

  removeNearExpiryBatch: async (inventoryId) => {
    await apiClient.delete(`/near-expiry/${inventoryId}`);
  }
};
