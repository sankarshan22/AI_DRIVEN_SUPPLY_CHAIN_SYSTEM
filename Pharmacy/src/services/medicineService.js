import { apiClient } from './api';

export const medicineService = {
  getMedicines: async (filters = {}) => {
    const res = await apiClient.get('/medicines', { params: filters });
    return res.data;
  },

  addMedicine: async (data) => {
    const res = await apiClient.post('/medicines', data);
    return res.data;
  },

  updateMedicine: async (id, data) => {
    const res = await apiClient.put(`/medicines/${id}`, data);
    return res.data;
  },

  deleteMedicine: async (id) => {
    const res = await apiClient.delete(`/medicines/${id}`);
    return res.data;
  }
};
