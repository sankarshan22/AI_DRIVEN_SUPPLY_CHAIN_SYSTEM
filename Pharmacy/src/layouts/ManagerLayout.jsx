import React from 'react';
import { AppLayout } from './AppLayout';
import { RoleGuard } from '../components/navigation/RoleGuard';

export const ManagerLayout = () => {
  return (
    <RoleGuard allowedRoles={['MANAGER']}>
      <AppLayout />
    </RoleGuard>
  );
};
