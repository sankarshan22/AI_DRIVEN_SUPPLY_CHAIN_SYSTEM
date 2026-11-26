import React from 'react';
import { AppLayout } from './AppLayout';
import { RoleGuard } from '../components/navigation/RoleGuard';

export const WarehouseLayout = () => {
  return (
    <RoleGuard allowedRoles={['WAREHOUSE', 'MANAGER']}>
      <AppLayout />
    </RoleGuard>
  );
};
