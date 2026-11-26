import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { notificationService } from '../../services/notificationService';
import { 
  Pill, 
  Bell, 
  User, 
  LogOut, 
  Shield, 
  Store, 
  Warehouse, 
  ChevronDown, 
  CheckCircle,
  ExternalLink
} from 'lucide-react';

export const TopNavbar = ({ onToggleSidebar }) => {
  const { user, logout, isManager, isStore, isWarehouse } = useAuth();
  const navigate = useNavigate();
  const [unreadCount, setUnreadCount] = useState(0);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [recentNotifs, setRecentNotifs] = useState([]);

  useEffect(() => {
    const fetchNotifications = async () => {
      try {
        const notifs = await notificationService.getNotifications();
        setRecentNotifs(notifs.slice(0, 5));
        setUnreadCount(notifs.filter(n => !n.is_read).length);
      } catch (e) {
        console.error("Failed to load notifications", e);
      }
    };
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const getRoleBadge = () => {
    if (isManager) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold">
          <Shield className="w-3.5 h-3.5" />
          MANAGER
        </span>
      );
    }
    if (isStore) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-700 text-xs font-bold">
          <Store className="w-3.5 h-3.5" />
          STORE #{user?.store_id}
        </span>
      );
    }
    if (isWarehouse) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-sky-50 border border-sky-200 text-sky-700 text-xs font-bold">
          <Warehouse className="w-3.5 h-3.5" />
          WAREHOUSE #{user?.warehouse_id}
        </span>
      );
    }
    return null;
  };

  return (
    <header className="h-16 bg-white border-b border-slate-200/80 sticky top-0 z-30 px-6 flex items-center justify-between shadow-xs">
      {/* Brand & Context */}
      <div className="flex items-center gap-4">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-600 to-navy-800 flex items-center justify-center text-white shadow-md shadow-teal-500/20 group-hover:scale-105 transition transform">
            <Pill className="w-5 h-5 text-teal-200" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-base tracking-tight text-slate-900">PharmaRefill</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-teal-100 text-teal-800 uppercase tracking-wider">AI AGENTS</span>
            </div>
            <p className="text-[11px] text-slate-500 font-medium">Inventory & Refill Management</p>
          </div>
        </Link>

        {/* User Identity Pill (EXPLICIT REQUIREMENT) */}
        <div className="hidden lg:flex items-center gap-2.5 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs">
          <span className="text-slate-500">Logged in as:</span>
          <span className="font-bold text-slate-800 font-mono">{user?.username}</span>
          <span className="text-slate-300">|</span>
          <span className="text-slate-500">Role:</span>
          {getRoleBadge()}
          {isStore && user?.store_name && (
            <>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500">Store:</span>
              <span className="font-semibold text-teal-900 max-w-[200px] truncate">{user?.store_name}</span>
            </>
          )}
          {isWarehouse && user?.warehouse_name && (
            <>
              <span className="text-slate-300">|</span>
              <span className="text-slate-500">Warehouse:</span>
              <span className="font-semibold text-sky-900 max-w-[220px] truncate">{user?.warehouse_name}</span>
            </>
          )}
        </div>
      </div>

      {/* Right Tools: Notifications & Profile */}
      <div className="flex items-center gap-3">
        
        {/* Notification Bell */}
        <div className="relative">
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition relative"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                {unreadCount}
              </span>
            )}
          </button>

          {/* Quick Notification Dropdown */}
          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-100 py-3 z-50 animate-fade-in">
              <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-800">Notifications</span>
                <Link to="/notifications" onClick={() => setShowNotifications(false)} className="text-[11px] text-teal-600 hover:underline">
                  View All
                </Link>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-slate-50">
                {recentNotifs.length === 0 ? (
                  <div className="p-4 text-center text-xs text-slate-400">No recent notifications</div>
                ) : (
                  recentNotifs.map(n => (
                    <Link
                      key={n.id}
                      to={n.link || '/notifications'}
                      onClick={() => setShowNotifications(false)}
                      className={`block px-4 py-2.5 hover:bg-slate-50 transition text-xs ${!n.is_read ? 'bg-teal-50/40' : ''}`}
                    >
                      <p className="font-semibold text-slate-800 truncate">{n.title}</p>
                      <p className="text-slate-500 line-clamp-2 mt-0.5 text-[11px]">{n.message}</p>
                      <span className="text-[10px] text-slate-400 mt-1 block">{n.timestamp}</span>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative">
          <button 
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="flex items-center gap-2 p-1.5 rounded-xl hover:bg-slate-100 transition border border-transparent hover:border-slate-200"
          >
            <div className="w-8 h-8 rounded-lg bg-slate-900 text-white font-bold text-xs flex items-center justify-center">
              {user?.username ? user.username.toUpperCase() : "U"}
            </div>
            <div className="text-left hidden md:block">
              <p className="text-xs font-bold text-slate-800 truncate max-w-[120px]">{user?.name || user?.username}</p>
              <p className="text-[10px] text-slate-400 font-medium">{user?.role}</p>
            </div>
            <ChevronDown className="w-4 h-4 text-slate-400" />
          </button>

          {/* User Menu Dropdown */}
          {showUserMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-fade-in">
              <div className="px-4 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900">{user?.name}</p>
                <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                <div className="mt-1.5">{getRoleBadge()}</div>
              </div>

              <div className="py-1">
                <Link
                  to="/settings"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition"
                >
                  <User className="w-4 h-4 text-slate-400" />
                  Profile & Settings
                </Link>
                <Link
                  to="/notifications"
                  onClick={() => setShowUserMenu(false)}
                  className="flex items-center gap-2 px-4 py-2 text-xs text-slate-700 hover:bg-slate-50 transition"
                >
                  <Bell className="w-4 h-4 text-slate-400" />
                  Notification Center
                </Link>
              </div>

              <div className="border-t border-slate-100 pt-1">
                <button
                  onClick={handleLogout}
                  className="w-full flex items-center gap-2 px-4 py-2 text-xs text-rose-600 hover:bg-rose-50 transition text-left font-medium"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            </div>
          )}
        </div>

      </div>
    </header>
  );
};
