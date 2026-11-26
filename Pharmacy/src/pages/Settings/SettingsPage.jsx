import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { authService } from '../../services/authService';
import { 
  Shield, 
  Store, 
  Warehouse, 
  Key, 
  Sliders, 
  CheckCircle
} from 'lucide-react';

export const SettingsPage = () => {
  const { user, logout, isStore, isWarehouse, isManager } = useAuth();

  // Password Form State
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [passwordError, setPasswordError] = useState(null);

  // System Preferences
  const [pollInterval, setPollInterval] = useState(
    () => localStorage.getItem('pharma_refill_poll_interval') || '3000'
  );

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(false);

    if (newPassword.length < 12) {
      setPasswordError("Password must be at least 12 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError("New passwords do not match.");
      return;
    }

    try {
      await authService.changePassword(currentPassword, newPassword);
      setPasswordSuccess(true);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setPasswordSuccess(false), 4000);
    } catch (error) {
      setPasswordError(error.response?.data?.detail || error.message || 'Password update failed.');
    }
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      
      {/* Header */}
      <div className="pb-2 border-b border-slate-200">
        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Profile & System Settings</h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Manage your operator credentials, assigned facility security clearance, and local application parameters
        </p>
      </div>

      {/* User Profile Card */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-4 pb-6 border-b border-slate-100">
          <div className="w-16 h-16 rounded-2xl bg-slate-900 text-white font-extrabold text-xl flex items-center justify-center shadow-lg">
            {user?.username ? user.username.toUpperCase() : "U"}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{user?.name}</h2>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isManager ? 'bg-indigo-100 text-indigo-800' :
                isStore ? 'bg-teal-100 text-teal-800' :
                'bg-sky-100 text-sky-800'
              }`}>
                {user?.role}
              </span>
            </div>
            <p className="text-xs text-slate-500 font-mono mt-0.5">{user?.email}</p>
          </div>
        </div>

        {/* Explicit Role & Facility Assignment Display */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6 text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1 uppercase font-bold text-[10px]">Security Clearance Role</span>
            <div className="flex items-center gap-2">
              <Shield className="w-4 h-4 text-teal-600" />
              <span className="font-extrabold text-slate-900">{user?.role}</span>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100">
            <span className="text-slate-400 block mb-1 uppercase font-bold text-[10px]">Assigned Operating Facility</span>
            {isStore && (
              <div className="flex items-center gap-2">
                <Store className="w-4 h-4 text-teal-600" />
                <span className="font-extrabold text-teal-900">{user?.store_name || `Store #${user?.store_id}`}</span>
              </div>
            )}
            {isWarehouse && (
              <div className="flex items-center gap-2">
                <Warehouse className="w-4 h-4 text-sky-600" />
                <span className="font-extrabold text-sky-900">{user?.warehouse_name || `Warehouse #${user?.warehouse_id}`}</span>
              </div>
            )}
            {isManager && (
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-600" />
                <span className="font-extrabold text-indigo-900">All Enterprise Pharmacy Stores & Warehouses</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Change Password Form */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <Key className="w-4 h-4 text-slate-600" />
          <h3 className="text-sm font-bold text-slate-900">Security Credentials & Password</h3>
        </div>

        {passwordSuccess && (
          <div className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600" />
            <span>Password updated successfully.</span>
          </div>
        )}

        {passwordError && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800">
            {passwordError}
          </div>
        )}

        <form onSubmit={handlePasswordSubmit} className="space-y-3 max-w-md text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Current Password</label>
            <input
              type="password"
              required
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">New Password (minimum 12 characters)</label>
            <input
              type="password"
              required
              minLength={12}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-teal-500"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Confirm New Password</label>
            <input
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-teal-500"
            />
          </div>

          <button
            type="submit"
            className="mt-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition shadow-xs"
          >
            Update Password
          </button>
        </form>
      </div>

      {/* Application Preferences */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
        <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-100">
          <Sliders className="w-4 h-4 text-slate-600" />
          <h3 className="text-sm font-bold text-slate-900">Application Preferences</h3>
        </div>

        <div className="space-y-4 max-w-md text-xs">
          <div>
            <label className="block font-bold text-slate-700 mb-1">LangGraph Real-Time Polling Interval</label>
            <select
              value={pollInterval}
              onChange={(e) => {
                setPollInterval(e.target.value);
                localStorage.setItem('pharma_refill_poll_interval', e.target.value);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden font-medium"
            >
              <option value="2000">2 Seconds (High Frequency)</option>
              <option value="3000">3 Seconds (Standard Recommended)</option>
              <option value="5000">5 Seconds (Low Bandwidth)</option>
            </select>
          </div>

        </div>

      </div>

    </div>
  );
};
