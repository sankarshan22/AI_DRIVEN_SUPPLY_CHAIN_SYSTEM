import axios from 'axios';

// Base API URL from environment variable or standard FastAPI local endpoint
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api';

// Create Central Axios Instance
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

// Attach Authorization Bearer Token
apiClient.interceptors.request.use(
  (config) => {
    try {
      const sessionRaw = localStorage.getItem('pharma_auth_session_v1');
      if (sessionRaw) {
        const session = JSON.parse(sessionRaw);
        if (session.access_token) {
          config.headers.Authorization = `Bearer ${session.access_token}`;
        }
      }
    } catch (e) {
      console.warn("Failed to retrieve auth token for request header", e);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor for Unauthorized Handling
apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      console.warn("Session expired or unauthorized. Logging out.");
      localStorage.removeItem('pharma_auth_session_v1');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login?expired=1';
      }
    }
    return Promise.reject(error);
  }
);

