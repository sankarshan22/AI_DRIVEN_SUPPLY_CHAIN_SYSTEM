import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { 
  LayoutDashboard, 
  ShoppingCart, 
  Pill, 
  Sparkles, 
  History, 
  AlertOctagon, 
  Receipt, 
  Users, 
  Store, 
  Warehouse, 
  BarChart3, 
  Bell, 
  Settings,
  HelpCircle,
  CalendarClock
} from 'lucide-react';

export const Sidebar = () => {
  const { user, isManager, isStore, isWarehouse } = useAuth();

  // Navigation Items per Role
  const managerLinks = [
    { label: "Main Dashboard", path: "/manager", icon: LayoutDashboard },
    { label: "Sales & POS", path: "/sales", icon: ShoppingCart },
    { label: "Medicine Inventory", path: "/inventory", icon: Pill },
    { label: "Near Expiry", path: "/near-expiry", icon: CalendarClock },
    { label: "Refill Recommendations", path: "/refills", icon: Sparkles, badge: "AI Agents" },
    { label: "Refill Job History", path: "/refills/history", icon: History },
    { label: "Failed Jobs & Retry", path: "/refills/failed", icon: AlertOctagon, alertBadge: true },
    { label: "Sales History", path: "/sales/history", icon: Receipt },
    { label: "Store Management", path: "/stores", icon: Store },
    { label: "Warehouse Inventory", path: "/warehouse/inventory", icon: Warehouse },
    { label: "User Management", path: "/users", icon: Users },
    { label: "Reports & Analytics", path: "/reports", icon: BarChart3 },
    { label: "Notifications", path: "/notifications", icon: Bell },
    { label: "Settings", path: "/settings", icon: Settings },
  ];

  const storeLinks = [
    { label: "Store Dashboard", path: "/store/dashboard", icon: LayoutDashboard },
    { label: "Point of Sale (Sell)", path: "/sales", icon: ShoppingCart },
    { label: "Store Inventory", path: "/inventory", icon: Pill },
    { label: "Near Expiry", path: "/near-expiry", icon: CalendarClock },
    { label: "Store Refill Recommendations", path: "/refills", icon: Sparkles, badge: "AI Agents" },
    { label: "Refill Job History", path: "/refills/history", icon: History },
    { label: "Sales History", path: "/sales/history", icon: Receipt },
    { label: "Notifications", path: "/notifications", icon: Bell },
    { label: "Profile & Settings", path: "/settings", icon: Settings },
  ];

  const warehouseLinks = [
    { label: "Warehouse Dashboard", path: "/warehouse/dashboard", icon: LayoutDashboard },
    { label: "Warehouse Inventory", path: "/warehouse/inventory", icon: Warehouse },
    { label: "Near Expiry", path: "/near-expiry", icon: CalendarClock },
    { label: "Incoming Refill Requests", path: "/refills", icon: Sparkles, badge: "AI Agents" },
    { label: "Refill History", path: "/refills/history", icon: History },
    { label: "Notifications", path: "/notifications", icon: Bell },
    { label: "Profile & Settings", path: "/settings", icon: Settings },
  ];

  const navItems = isManager ? managerLinks : isStore ? storeLinks : warehouseLinks;

  return (
    <aside className="w-64 bg-slate-900 text-slate-300 flex flex-col shrink-0 min-h-[calc(100vh-4rem)] border-r border-slate-800">
      
      {/* Scope Status Banner */}
      <div className="p-4 border-b border-slate-800/80 bg-slate-950/40">
        <p className="text-[10px] font-bold uppercase tracking-wider text-teal-400">Security Clearance Scope</p>
        <div className="mt-1 flex items-center justify-between">
          <span className="text-xs font-semibold text-white truncate">
            {isManager && "Enterprise Management"}
            {isStore && `Store #${user?.store_id} (${user?.username})`}
            {isWarehouse && `Warehouse #${user?.warehouse_id} (${user?.username})`}
          </span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-teal-300 font-mono">
            RBAC OK
          </span>
        </div>
      </div>

      {/* Nav List */}
      <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                `flex items-center justify-between px-3.5 py-2.5 rounded-xl text-xs font-medium transition ${
                  isActive
                    ? 'bg-teal-600 text-white font-bold shadow-sm shadow-teal-700/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`
              }
            >
              <div className="flex items-center gap-3">
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </div>
              {item.badge && (
                <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-teal-800/80 text-teal-200">
                  {item.badge}
                </span>
              )}
              {item.alertBadge && (
                <span className="w-2 h-2 rounded-full bg-rose-500 animate-ping"></span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-slate-800/80 text-[11px] text-slate-500 flex items-center justify-between">
        <span>FastAPI + LangGraph</span>
        <span className="text-teal-400">v1.2.0</span>
      </div>

    </aside>
  );
};
