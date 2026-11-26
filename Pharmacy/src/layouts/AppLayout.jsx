import React from 'react';
import { Outlet } from 'react-router-dom';
import { TopNavbar } from '../components/navigation/TopNavbar';
import { Sidebar } from '../components/navigation/Sidebar';

export const AppLayout = () => {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <TopNavbar />
      <div className="flex-1 flex overflow-hidden">
        <Sidebar />
        <main className="flex-1 overflow-y-auto p-6 md:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
};
