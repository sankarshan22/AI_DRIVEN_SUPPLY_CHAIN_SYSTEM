import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { notificationService } from '../../services/notificationService';
import { 
  Bell, 
  CheckCheck, 
  Sparkles, 
  ArrowRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';

export const NotificationsPage = () => {
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('ALL');

  const loadNotifs = async () => {
    setLoading(true);
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch (e) {
      console.error("Failed to load notifications", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadNotifs();
  }, []);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
    } catch (e) {
      console.error(e);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const filtered = notifications.filter(n => {
    if (filterType === 'UNREAD') return !n.is_read;
    if (filterType === 'ALERTS') return n.type === 'JOB_FAILED';
    return true;
  });

  const getNotificationIcon = (type) => {
    if (type === 'JOB_FAILED') return <AlertCircle className="w-5 h-5 text-rose-500" />;
    if (type === 'AGENT_SUCCESS') return <Sparkles className="w-5 h-5 text-teal-600" />;
    return <Bell className="w-5 h-5 text-sky-600" />;
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-4xl mx-auto">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Notification Center</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Refill job outcomes. Read status is saved in this browser; low-stock alerts are unavailable because the database has no reorder thresholds.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex bg-white border border-slate-200 rounded-xl p-1 text-xs shadow-xs">
            {['ALL', 'UNREAD', 'ALERTS'].map(f => (
              <button
                key={f}
                onClick={() => setFilterType(f)}
                className={`px-3 py-1 rounded-lg font-bold transition ${
                  filterType === f ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <button
            onClick={handleMarkAllRead}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition flex items-center gap-1.5"
          >
            <CheckCheck className="w-4 h-4 text-slate-500" />
            Mark All as Read
          </button>
        </div>
      </div>

      {/* Notifications Feed */}
      <div className="space-y-3">
        {loading ? (
          <div className="py-16 text-center text-slate-400">Loading notifications...</div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">
            <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
            <p className="font-bold text-slate-700">No Notifications</p>
            <p className="text-xs text-slate-400 mt-0.5">You are completely up to date.</p>
          </div>
        ) : (
          filtered.map(notif => (
            <div
              key={notif.id}
              className={`p-4 rounded-2xl border transition flex items-start gap-3.5 shadow-2xs ${
                !notif.is_read
                  ? 'bg-white border-teal-200/90 shadow-sm'
                  : 'bg-slate-50/70 border-slate-200/70 opacity-80'
              }`}
            >
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 shrink-0">
                {getNotificationIcon(notif.type)}
              </div>

              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">{notif.title}</h4>
                  <span className="text-[11px] text-slate-400">{notif.timestamp}</span>
                </div>

                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {notif.message}
                </p>

                <div className="mt-3 flex items-center gap-3 text-xs">
                  {notif.link && (
                    <Link
                      to={notif.link}
                      className="text-teal-700 font-bold hover:underline flex items-center gap-1"
                    >
                      View Resource <ArrowRight className="w-3 h-3" />
                    </Link>
                  )}

                  {!notif.is_read && (
                    <button
                      onClick={() => handleMarkAsRead(notif.id)}
                      className="text-slate-400 hover:text-slate-700 text-[11px] font-medium"
                    >
                      Mark as Read
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
};
