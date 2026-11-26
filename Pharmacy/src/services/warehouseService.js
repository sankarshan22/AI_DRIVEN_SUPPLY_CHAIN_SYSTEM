import { apiClient } from './api';

export const warehouseService = {
  getInventory: async (warehouseId, filters = {}) => {
    const endpoint = warehouseId === null || warehouseId === undefined
      ? '/warehouses/inventory'
      : `/warehouses/${warehouseId}/inventory`;
    const res = await apiClient.get(endpoint, { params: filters });
    return res.data;
  }
};
