import { apiClient } from './api';

export const authService = {
  login: async (username, password) => {
    const res = await apiClient.post('/auth/login', { username, password });
    localStorage.setItem('pharma_auth_session_v1', JSON.stringify(res.data));
    return res.data;
  },

  getCurrentUser: () => {
    try {
      const session = localStorage.getItem('pharma_auth_session_v1');
      return session ? JSON.parse(session) : null;
    } catch (error) {
      console.error('Stored authentication session is invalid.', error);
      localStorage.removeItem('pharma_auth_session_v1');
      return null;
    }
  },

  verifyCurrentUser: async () => {
    const res = await apiClient.get('/auth/me');
    const session = authService.getCurrentUser();
    const verifiedSession = { ...session, ...res.data };
    localStorage.setItem('pharma_auth_session_v1', JSON.stringify(verifiedSession));
    return verifiedSession;
  },

  changePassword: async (current_password, new_password) => {
    const res = await apiClient.post('/auth/password', { current_password, new_password });
    return res.data;
  },

  logout: async () => {
    try {
      await apiClient.post('/auth/logout');
    } catch (error) {
      if (error.response) {
        throw error;
      }
      console.warn('Logout endpoint was unreachable; clearing the local session.', error);
    } finally {
      localStorage.removeItem('pharma_auth_session_v1');
    }
  }
};
