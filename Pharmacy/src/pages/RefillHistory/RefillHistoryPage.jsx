import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { refillService } from '../../services/refillService';
import { storeService } from '../../services/storeService';
import { 
  History, 
  Search, 
  Filter, 
  Eye, 
  RotateCw, 
  Calendar, 
  Clock, 
  Store, 
  CheckCircle, 
  AlertCircle 
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { RefillJobDrawer } from '../../components/common/RefillJobDrawer';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const RefillHistoryPage = () => {
  const { user, isStore, isManager, isWarehouse } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  // Selected Job for Drawer
  const [selectedJob, setSelectedJob] = useState(null);
  const [retryModalJob, setRetryModalJob] = useState(null);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    if (isManager) {
      storeService.getStores().then(setStores).catch(console.error);
    }
  }, [isManager]);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const filters = {};
      if (isStore) filters.store_id = user.store_id;
      else if (isManager && storeFilter !== 'ALL') filters.store_id = Number(storeFilter);

      if (statusFilter !== 'ALL') filters.status = statusFilter;

      const data = await refillService.getRefillJobs(filters);
      setJobs(data);
    } catch (e) {
      console.error("Failed to load refill history", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
    const unsub = refillService.subscribe(() => {
      loadHistory();
    });
    return () => unsub();
  }, [storeFilter, statusFilter, user]);

  const filtered = jobs.filter(j => {
    const q = searchQuery.toLowerCase();
    const matchSearch = String(j.id).toLowerCase().includes(q) || 
                        j.medicine_name.toLowerCase().includes(q) ||
                        (j.store_name && j.store_name.toLowerCase().includes(q));
    const matchDate = !dateFilter || j.created_at.startsWith(dateFilter);
    return matchSearch && matchDate;
  });

  const handleExecuteRetry = async () => {
    if (!retryModalJob) return;
    setIsRetrying(true);
    try {
      await refillService.retryJob(retryModalJob.id);
      setRetryModalJob(null);
      await loadHistory();
    } catch (e) {
      alert("Retry failed: " + e.message);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Refill Job History</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Audit trail of all autonomous LangGraph agent refill executions
          </p>
        </div>

        <button
          onClick={loadHistory}
          className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-xs flex items-center gap-1.5 text-xs font-semibold"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Job ID or Medicine..."
            className="w-full pl-10 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-teal-500"
          />
        </div>

        {/* Store Filter */}
        {isManager ? (
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="ALL">All Stores</option>
            {stores.map(s => (
              <option key={s.id} value={s.id}>Store #{s.id} - {s.name}</option>
            ))}
          </select>
        ) : (
          <div className="px-3 py-2 bg-teal-50 border border-teal-200 rounded-xl text-xs font-bold text-teal-900">
            {isWarehouse ? 'Warehouse requests' : user?.store_name}
          </div>
        )}

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
        >
          <option value="ALL">All Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
        </select>

        {/* Date Filter */}
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-hidden"
        />
      </div>

      {/* History Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4">Job ID</th>
                {!isWarehouse && <th className="py-3 px-4">Store Facility</th>}
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4 text-right">Sold Qty</th>
                <th className="py-3 px-4">Job Status</th>
                <th className="py-3 px-4 text-center">Attempts</th>
                <th className="py-3 px-4">Created Timestamp</th>
                <th className="py-3 px-4">Last Evaluated</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={isWarehouse ? 8 : 9} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading job execution history...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={isWarehouse ? 8 : 9} className="py-12 text-center text-slate-400">
                    No refill job history records found matching criteria.
                  </td>
                </tr>
              ) : (
                filtered.map(job => (
                  <tr 
                    key={job.id} 
                    onClick={() => setSelectedJob(job)}
                    className="hover:bg-slate-50/80 transition cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-teal-800">{job.id}</td>
                    {!isWarehouse && <td className="py-3.5 px-4 font-semibold text-slate-800">{job.store_name}</td>}
                    <td className="py-3.5 px-4 font-bold text-slate-900">{job.medicine_name}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">{job.quantity_sold}</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={job.status} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-center font-bold text-slate-700">
                      <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px]">
                        {job.attempts || 1}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {new Date(job.created_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {new Date(job.updated_at || job.created_at).toLocaleTimeString()}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => setSelectedJob(job)}
                          className="p-1.5 text-slate-400 hover:text-teal-600 rounded-lg hover:bg-slate-100 transition"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {!isWarehouse && job.status === 'failed' && (
                          <button
                            onClick={() => setRetryModalJob(job)}
                            className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-bold transition shadow-xs"
                          >
                            Retry
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Details Drawer */}
      <RefillJobDrawer
        job={selectedJob}
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        onRetry={(jobId) => {
          setSelectedJob(null);
          setRetryModalJob({ id: jobId });
        }}
      />

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={!isWarehouse && !!retryModalJob}
        title="Confirm Refill Job Retry"
        message={`Are you sure you want to retry Refill Job ${retryModalJob?.id}? This will return the existing job to pending. To run the agents, use Run AI Refill Recommendations on the recommendations page.`}
        confirmText="Confirm Retry"
        variant="warning"
        isLoading={isRetrying}
        onConfirm={handleExecuteRetry}
        onClose={() => setRetryModalJob(null)}
      />

    </div>
  );
};
