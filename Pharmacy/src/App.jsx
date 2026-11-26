import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ProtectedRoute } from './components/navigation/ProtectedRoute';
import { RoleGuard } from './components/navigation/RoleGuard';
import { AppLayout } from './layouts/AppLayout';

// Pages
import { LoginPage } from './pages/Login/LoginPage';
import { ManagerDashboard } from './pages/Dashboard/ManagerDashboard';
import { StoreDashboard } from './pages/StoreDashboard/StoreDashboard';
import { WarehouseDashboard } from './pages/WarehouseDashboard/WarehouseDashboard';
import { SalesPage } from './pages/Sales/SalesPage';
import { MedicineInventoryPage } from './pages/Inventory/MedicineInventoryPage';
import { NearExpiryPage } from './pages/NearExpiry/NearExpiryPage';
import { RefillRecommendationsPage } from './pages/RefillRecommendations/RefillRecommendationsPage';
import { RefillHistoryPage } from './pages/RefillHistory/RefillHistoryPage';
import { FailedJobsPage } from './pages/FailedJobs/FailedJobsPage';
import { SalesHistoryPage } from './pages/SalesHistory/SalesHistoryPage';
import { StoreManagementPage } from './pages/StoreManagement/StoreManagementPage';
import { WarehouseInventoryPage } from './pages/WarehouseInventory/WarehouseInventoryPage';
import { UserManagementPage } from './pages/UserManagement/UserManagementPage';
import { ReportsPage } from './pages/Reports/ReportsPage';
import { NotificationsPage } from './pages/Notifications/NotificationsPage';
import { SettingsPage } from './pages/Settings/SettingsPage';

// Smart Home Redirection based on Authenticated Role
const RoleBasedHomeRedirect = () => {
  const { user, isAuthenticated } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;

  if (user?.role === 'MANAGER') return <Navigate to="/manager" replace />;
  if (user?.role === 'STORE') return <Navigate to="/store/dashboard" replace />;
  if (user?.role === 'WAREHOUSE') return <Navigate to="/warehouse/dashboard" replace />;

  return <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          {/* Public Route */}
          <Route path="/login" element={<LoginPage />} />

          {/* Protected Routes inside AppLayout */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <AppLayout />
              </ProtectedRoute>
            }
          >
            {/* Index Smart Redirect */}
            <Route index element={<RoleBasedHomeRedirect />} />

            {/* Manager Enterprise Dashboard */}
            <Route
              path="manager"
              element={
                <RoleGuard allowedRoles={['MANAGER']}>
                  <ManagerDashboard />
                </RoleGuard>
              }
            />
            <Route path="dashboard" element={<Navigate to="/manager" replace />} />

            {/* Store Portal Dashboard */}
            <Route
              path="store/dashboard"
              element={
                <RoleGuard allowedRoles={['STORE', 'MANAGER']}>
                  <StoreDashboard />
                </RoleGuard>
              }
            />

            {/* Warehouse Portal Dashboard */}
            <Route
              path="warehouse/dashboard"
              element={
                <RoleGuard allowedRoles={['WAREHOUSE', 'MANAGER']}>
                  <WarehouseDashboard />
                </RoleGuard>
              }
            />

            {/* Core Sales / POS */}
            <Route
              path="sales"
              element={
                <RoleGuard allowedRoles={['STORE', 'MANAGER']}>
                  <SalesPage />
                </RoleGuard>
              }
            />

            {/* Medicine Inventory */}
            <Route path="inventory" element={<MedicineInventoryPage />} />
            <Route
              path="near-expiry"
              element={
                <RoleGuard allowedRoles={['MANAGER', 'STORE', 'WAREHOUSE']}>
                  <NearExpiryPage />
                </RoleGuard>
              }
            />

            {/* Refill Recommendations */}
            <Route path="refills" element={<RefillRecommendationsPage />} />
            <Route path="recommendations" element={<Navigate to="/refills" replace />} />

            {/* Refill Job History */}
            <Route path="refills/history" element={<RefillHistoryPage />} />

            {/* Failed Jobs & Retry */}
            <Route path="refills/failed" element={<FailedJobsPage />} />

            {/* Sales Transaction History */}
            <Route path="sales/history" element={<SalesHistoryPage />} />

            {/* Store Management (Manager Only) */}
            <Route
              path="stores"
              element={
                <RoleGuard allowedRoles={['MANAGER']}>
                  <StoreManagementPage />
                </RoleGuard>
              }
            />

            {/* Warehouse Bulk Inventory */}
            <Route
              path="warehouse/inventory"
              element={
                <RoleGuard allowedRoles={['WAREHOUSE', 'MANAGER']}>
                  <WarehouseInventoryPage />
                </RoleGuard>
              }
            />

            {/* User Management (Manager Only) */}
            <Route
              path="users"
              element={
                <RoleGuard allowedRoles={['MANAGER']}>
                  <UserManagementPage />
                </RoleGuard>
              }
            />

            {/* Reports & Analytics */}
            <Route
              path="reports"
              element={
                <RoleGuard allowedRoles={['MANAGER']}>
                  <ReportsPage />
                </RoleGuard>
              }
            />

            {/* Notification Center */}
            <Route path="notifications" element={<NotificationsPage />} />

            {/* Profile & Settings */}
            <Route path="settings" element={<SettingsPage />} />
            <Route path="profile" element={<Navigate to="/settings" replace />} />
          </Route>

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
