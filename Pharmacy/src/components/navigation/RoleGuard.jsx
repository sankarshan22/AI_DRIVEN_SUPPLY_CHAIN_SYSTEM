import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { ShieldAlert } from 'lucide-react';

export const RoleGuard = ({ allowedRoles = [], children }) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    // If not allowed, redirect to their role-specific home page
    let redirectPath = '/login';
    if (user.role === 'MANAGER') redirectPath = '/manager';
    else if (user.role === 'STORE') redirectPath = '/store/dashboard';
    else if (user.role === 'WAREHOUSE') redirectPath = '/warehouse/dashboard';

    return (
      <div className="p-8 max-w-xl mx-auto my-12 bg-white rounded-xl shadow-sm border border-rose-200">
        <div className="flex items-center gap-3 text-rose-600 mb-3">
          <ShieldAlert className="w-8 h-8" />
          <h2 className="text-xl font-bold">Access Restricted (RBAC Policy)</h2>
        </div>
        <p className="text-slate-600 text-sm mb-4">
          Your role (<span className="font-semibold text-slate-800">{user.role}</span>) does not have authorization to view this management resource.
          {user.role === 'STORE' && ` As a Store user (${user.username}), access is restricted strictly to your assigned store (${user.store_name || user.store_id}).`}
          {user.role === 'WAREHOUSE' && ` As a Warehouse user (${user.username}), access is restricted to your assigned distribution facility.`}
        </p>
        <div className="flex justify-end">
          <a
            href={redirectPath}
            className="px-4 py-2 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition"
          >
            Return to Authorized Dashboard
          </a>
        </div>
      </div>
    );
  }

  return children;
};
