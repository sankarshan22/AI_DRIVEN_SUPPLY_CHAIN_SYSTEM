import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { refillService } from '../../services/refillService';
import { 
  AlertOctagon, 
  RotateCw, 
  Search, 
  AlertCircle, 
  Eye, 
  Clock, 
  Store, 
  Pill,
  CheckCircle,
  HelpCircle
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { RefillJobDrawer } from '../../components/common/RefillJobDrawer';

export const FailedJobsPage = () => {
  const { user, isStore, isWarehouse } = useAuth();

  const [failedJobs, setFailedJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Retry Modal State
  const [retryModalJob, setRetryModalJob] = useState(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [retryToast, setRetryToast] = useState(null);

  // Details Drawer
  const [selectedJob, setSelectedJob] = useState(null);

  const loadFailedJobs = async () => {
    setLoading(true);
    try {
      const filters = { status: 'failed' };
      if (isStore) filters.store_id = user.store_id;

      const data = await refillService.getRefillJobs(filters);
      setFailedJobs(data);
    } catch (e) {
      console.error("Failed to load failed jobs", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadFailedJobs();
    const unsub = refillService.subscribe(() => {
      loadFailedJobs();
    });
    return () => unsub();
  }, [user]);

  const filtered = failedJobs.filter(j => {
    const q = searchQuery.toLowerCase();
    return (
      String(j.id).toLowerCase().includes(q) ||
      j.medicine_name.toLowerCase().includes(q) ||
      (!isWarehouse && j.store_name && j.store_name.toLowerCase().includes(q)) ||
      (!isWarehouse && j.error_message && j.error_message.toLowerCase().includes(q))
    );
  });

  // Explicit Retry Trigger
  const handleExecuteRetry = async () => {
    if (!retryModalJob) return;
    setIsRetrying(true);
    try {
      const result = await refillService.retryJob(retryModalJob.id);
      setRetryToast({
        title: "Job Requeued",
        message: result.message
      });
      setRetryModalJob(null);
      await loadFailedJobs();

      setTimeout(() => {
        setRetryToast(null);
      }, 5000);
    } catch (err) {
      alert("Retry failed: " + err.message);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Toast Notification */}
      {retryToast && (
        <div className="p-4 bg-teal-50 border border-teal-200 rounded-2xl flex items-center justify-between text-xs text-teal-800 shadow-sm animate-fade-in">
          <div className="flex items-center gap-3">
            <CheckCircle className="w-5 h-5 text-teal-600" />
            <div>
              <p className="font-bold">{retryToast.title}</p>
              <p className="text-teal-700">{retryToast.message}</p>
            </div>
          </div>
          <button onClick={() => setRetryToast(null)} className="text-teal-600 font-bold hover:underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Failed Refill Jobs & Diagnostics</h1>
            <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-bold uppercase tracking-wider">
              {failedJobs.length} Failed
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manual operator review and explicit LangGraph pipeline retry authorization
          </p>
        </div>

        <button
          onClick={loadFailedJobs}
          className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-xs flex items-center gap-1.5 text-xs font-semibold"
        >
          <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Business Policy Banner */}
      <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 flex items-start gap-3">
        <HelpCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs text-amber-900 leading-relaxed">
          <span className="font-bold">Workflow rule:</span> Failed jobs are not automatically retried. <strong>Retry</strong> only resets a job to <code>pending</code>; agents run only after an authorized user clicks <strong>Run AI Refill Recommendations</strong>.
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
        <div className="relative w-full md:w-96">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search failed jobs by ID, medicine, store, or error diagnostic..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-rose-500"
          />
        </div>
      </div>

      {/* Failed Jobs Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4">Job ID</th>
                <th className="py-3 px-4">Medicine</th>
                {!isWarehouse && <th className="py-3 px-4">Store Facility</th>}
                <th className="py-3 px-4 text-right">Sold Qty</th>
                <th className="py-3 px-4 text-center">Attempts</th>
                {!isWarehouse && <th className="py-3 px-4">Last Error Diagnostic</th>}
                <th className="py-3 px-4">Failure Timestamp</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={isWarehouse ? 6 : 8} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-rose-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading failed job exceptions...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={isWarehouse ? 6 : 8} className="py-12 text-center text-slate-400">
                    <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
                    <p className="font-bold text-slate-700">No Failed Refill Jobs</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">All agent refill decisions have processed without error.</p>
                  </td>
                </tr>
              ) : (
                filtered.map(job => (
                  <tr 
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    className="hover:bg-rose-50/30 transition cursor-pointer"
                  >
                    <td className="py-3.5 px-4 font-mono font-bold text-rose-700">{job.id}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{job.medicine_name}</td>
                    {!isWarehouse && <td className="py-3.5 px-4 font-medium text-slate-800">{job.store_name}</td>}
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">{job.quantity_sold}</td>
                    <td className="py-3.5 px-4 text-center">
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-mono text-[11px] font-bold">
                        {job.attempts || 1}
                      </span>
                    </td>
                    {!isWarehouse && <td className="py-3.5 px-4 max-w-xs">
                      <p className="text-[11px] text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-100 line-clamp-2">
                        {job.error_message || "Agent execution timed out or MCP tool returned non-zero exit status."}
                      </p>
                    </td>}
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {new Date(job.updated_at || job.created_at).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setSelectedJob(job)}
                          className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        {/* Explicit User Retry Button */}
                        {!isWarehouse && <button
                          onClick={() => setRetryModalJob(job)}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 active:bg-rose-800 text-white rounded-lg text-xs font-bold transition flex items-center gap-1.5 shadow-sm shadow-rose-600/30"
                        >
                          <RotateCw className="w-3.5 h-3.5" />
                          Retry
                        </button>}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Refill Drawer */}
      <RefillJobDrawer
        job={selectedJob}
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        onRetry={(jobId) => {
          setSelectedJob(null);
          setRetryModalJob({ id: jobId });
        }}
      />

      {/* Explicit Confirmation Dialog before Retry (CRITICAL REQUIREMENT) */}
      <ConfirmationModal
        isOpen={!isWarehouse && !!retryModalJob}
        title={`Authorize Retry for ${retryModalJob?.id}`}
        message={`Are you sure you want to retry Refill Job ${retryModalJob?.id} (${retryModalJob?.medicine_name})? This will return the existing job to pending. To run the agents, use Run AI Refill Recommendations on the recommendations page.`}
        confirmText="Confirm & Retry"
        variant="warning"
        isLoading={isRetrying}
        onConfirm={handleExecuteRetry}
        onClose={() => setRetryModalJob(null)}
      />

    </div>
  );
};
