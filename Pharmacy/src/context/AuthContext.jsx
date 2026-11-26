import React, { createContext, useContext, useState, useEffect } from 'react';
import { authService } from '../services/authService';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => authService.getCurrentUser());
  const [loading, setLoading] = useState(() => !!authService.getCurrentUser());
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    if (user) {
      authService.verifyCurrentUser()
        .then((currentUser) => {
          if (active) setUser(currentUser);
        })
        .catch(() => {
          if (active) setUser(null);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    const handleStorageChange = () => {
      const current = authService.getCurrentUser();
      setUser(current);
    };
    window.addEventListener('storage', handleStorageChange);
    return () => {
      active = false;
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  const login = async (username, password) => {
    setLoading(true);
    setError(null);
    try {
      const authData = await authService.login(username, password);
      setUser(authData);
      return authData;
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Login failed. Please check your credentials.';
      setError(msg);
      throw new Error(msg);
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await authService.logout();
    } finally {
      setUser(null);
      setLoading(false);
    }
  };

  const isManager = user?.role === 'MANAGER';
  const isStore = user?.role === 'STORE';
  const isWarehouse = user?.role === 'WAREHOUSE';

  // Helper to get authorized store ID:
  // If STORE user, strictly returns user.store_id
  // If MANAGER, returns null (or the passed requestedId if manager chooses to view a specific store)
  const getEffectiveStoreId = (requestedStoreId = null) => {
    if (isStore) return user.store_id;
    if (isManager) return requestedStoreId ? Number(requestedStoreId) : null;
    return null;
  };

  // Helper to get authorized warehouse ID
  const getEffectiveWarehouseId = (requestedWhId = null) => {
    if (isWarehouse) return user.warehouse_id;
    if (isManager) return requestedWhId ? Number(requestedWhId) : null;
    return null;
  };

  const value = {
    user,
    isAuthenticated: !!user,
    loading,
    error,
    login,
    logout,
    isManager,
    isStore,
    isWarehouse,
    getEffectiveStoreId,
    getEffectiveWarehouseId
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
