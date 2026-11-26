import React from 'react';
import { AppLayout } from './AppLayout';
import { RoleGuard } from '../components/navigation/RoleGuard';

export const StoreLayout = () => {
  return (
    <RoleGuard allowedRoles={['STORE', 'MANAGER']}>
      <AppLayout />
    </RoleGuard>
  );
};
