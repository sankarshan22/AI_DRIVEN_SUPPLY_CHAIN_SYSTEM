import { apiClient } from './api';

export const userService = {
  getUsers: async () => {
    const res = await apiClient.get('/users');
    return res.data;
  },

  createUser: async (userData) => {
    const res = await apiClient.post('/users', userData);
    return res.data;
  },

  updateUser: async (id, userData) => {
    const res = await apiClient.put(`/users/${id}`, userData);
    return res.data;
  },

  toggleUserStatus: async (id) => {
    const res = await apiClient.patch(`/users/${id}/status`);
    return res.data;
  }
};
