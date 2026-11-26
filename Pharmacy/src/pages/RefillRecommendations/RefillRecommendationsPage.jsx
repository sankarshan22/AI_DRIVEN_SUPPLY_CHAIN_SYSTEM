import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { refillService } from '../../services/refillService';
import { storeService } from '../../services/storeService';
import { 
  Sparkles, 
  Search, 
  Filter, 
  Eye, 
  RotateCw, 
  Bot, 
  Store, 
  Warehouse, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  Calendar,
  X,
  Check
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { RefillJobDrawer } from '../../components/common/RefillJobDrawer';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const RefillRecommendationsPage = () => {
  const { user, isStore, isManager, isWarehouse } = useAuth();

  const [jobs, setJobs] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');

  // Drawer & Retry state
  const [selectedJob, setSelectedJob] = useState(null);
  const [retryModalJob, setRetryModalJob] = useState(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [isRunningRecommendations, setIsRunningRecommendations] = useState(false);
  const [runMessage, setRunMessage] = useState(null);
  const [processingDecision, setProcessingDecision] = useState(null);
  const [decisionMessage, setDecisionMessage] = useState(null);

  useEffect(() => {
    if (isManager) {
      storeService.getStores().then(setStores).catch(console.error);
    }
  }, [isManager]);

  const loadJobs = async () => {
    setLoading(true);
    try {
      const filters = {};
      if (isStore) {
        filters.store_id = user.store_id; // RBAC isolation
      } else if (isManager && storeFilter !== 'ALL') {
        filters.store_id = Number(storeFilter);
      }
      if (statusFilter !== 'ALL') {
        filters.status = statusFilter;
      }
      const data = await refillService.getRefillJobs(filters);
      setJobs(data);
      return data;
    } catch (e) {
      console.error("Failed to load refill recommendations", e);
      return [];
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadJobs();
    const unsub = refillService.subscribe(() => {
      loadJobs();
    });
    return () => unsub();
  }, [storeFilter, statusFilter, user]);

  // Filtering
  const filteredJobs = jobs.filter(j => {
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
      await loadJobs();
    } catch (err) {
      alert("Retry failed: " + err.message);
    } finally {
      setIsRetrying(false);
    }
  };

  const handleRunRecommendations = async () => {
    setIsRunningRecommendations(true);
    setRunMessage(null);
    try {
      const filters = {};
      if (isStore) {
        filters.store_id = user.store_id;
      } else if (isManager && storeFilter !== 'ALL') {
        filters.store_id = Number(storeFilter);
      }
      const result = await refillService.runRecommendations(filters);
      setRunMessage({ type: 'success', text: result.message });
      await loadJobs();
    } catch (error) {
      const detail = error.response?.data?.detail;
      setRunMessage({
        type: 'error',
        text: typeof detail === 'string' ? detail : error.message || 'Could not start AI refill recommendations.',
      });
    } finally {
      setIsRunningRecommendations(false);
    }
  };

  const handleHumanDecision = async (job, agentType, humanDecision) => {
    const key = `${job.id}:${agentType}`;
    setProcessingDecision(key);
    setDecisionMessage(null);
    try {
      const result = await refillService.recordHumanDecision(job.id, agentType, humanDecision);
      setDecisionMessage({ type: 'success', text: result.message });
      const refreshedJobs = await loadJobs();
      if (selectedJob?.id === job.id) {
        setSelectedJob(refreshedJobs.find((item) => item.id === job.id) || null);
      }
    } catch (error) {
      const detail = error.response?.data?.detail;
      setDecisionMessage({
        type: 'error',
        text: typeof detail === 'string' ? detail : detail?.message || error.message || 'Could not record this decision.',
      });
    } finally {
      setProcessingDecision(null);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">AI Refill Recommendations</h1>
            <span className="px-2 py-0.5 rounded-full bg-teal-100 text-teal-800 text-[10px] font-bold uppercase tracking-wider">
              LangGraph Powered
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {isStore
              ? `Autonomous replenishments strictly filtered for ${user?.store_name || `Store #${user?.store_id}`}`
              : "Review Store Agent and Warehouse Agent autonomous replenishment decisions"}
          </p>
        </div>

        <div className="flex items-center gap-2 self-start md:self-auto">
          {(isManager || isStore) && (
            <button
              onClick={handleRunRecommendations}
              disabled={isRunningRecommendations}
              className="px-3 py-2 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-60 text-white transition shadow-xs flex items-center gap-2 text-xs font-semibold"
            >
              <Sparkles className={`w-3.5 h-3.5 ${isRunningRecommendations ? 'animate-pulse' : ''}`} />
              {isRunningRecommendations ? 'Starting AI Recommendations...' : 'Run AI Refill Recommendations'}
            </button>
          )}
          <button
            onClick={loadJobs}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-xs flex items-center gap-2 text-xs font-semibold"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
            Refresh Pipeline
          </button>
        </div>
      </div>

      {runMessage && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            runMessage.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-teal-200 bg-teal-50 text-teal-800'
          }`}
        >
          {runMessage.text}
        </div>
      )}
      {decisionMessage && (
        <div
          role="status"
          className={`rounded-xl border px-4 py-3 text-xs font-medium ${
            decisionMessage.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : 'border-teal-200 bg-teal-50 text-teal-800'
          }`}
        >
          {decisionMessage.text}
        </div>
      )}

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

        {/* Store Filter (Hidden for Store users for RBAC security) */}
        {isManager ? (
          <select
            value={storeFilter}
            onChange={(e) => setStoreFilter(e.target.value)}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="ALL">All Pharmacy Stores</option>
            {stores.map(s => (
              <option key={s.id} value={s.id}>Store #{s.id} - {s.name}</option>
            ))}
          </select>
        ) : (
          <div className="px-3 py-2 bg-teal-50 border border-teal-200 rounded-xl text-xs font-bold text-teal-900 flex items-center gap-2">
            {isWarehouse ? <Warehouse className="w-3.5 h-3.5 text-sky-600" /> : <Store className="w-3.5 h-3.5 text-teal-600" />}
            <span>{isWarehouse ? 'Warehouse requests' : user?.store_name || `Store #${user?.store_id}`}</span>
          </div>
        )}

        {/* Status Filter */}
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
        >
          <option value="ALL">All Refill Statuses</option>
          <option value="pending">Pending</option>
          <option value="in_progress">In Progress</option>
          <option value="success">Success</option>
          <option value="failed">Failed</option>
        </select>

        {/* Date Filter */}
        <div className="relative">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-hidden"
          />
        </div>
      </div>

      {/* Recommendations Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4">Job ID</th>
                {!isWarehouse && <th className="py-3 px-4">Store Facility</th>}
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4 text-right">Sold Qty</th>
                {!isWarehouse && <th className="py-3 px-4">Store Agent Decision</th>}
                <th className="py-3 px-4">Warehouse Agent Decision</th>
                {!isWarehouse && <th className="py-3 px-4 text-right">Recommended Qty</th>}
                <th className="py-3 px-4">Job Status</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={isWarehouse ? 7 : 10} className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Fetching refill recommendations...
                  </td>
                </tr>
              ) : filteredJobs.length === 0 ? (
                <tr>
                  <td colSpan={isWarehouse ? 7 : 10} className="py-12 text-center text-slate-400">
                    No refill recommendations found. Sales create pending jobs; run AI refill recommendations to evaluate them.
                  </td>
                </tr>
              ) : (
                filteredJobs.map(job => {
                  const decisions = job.decisions || {};
                  const storeDec = decisions.store_agent_decision;
                  const whDec = decisions.warehouse_agent_decision;
                  const storeQuantity = Number(storeDec?.recommended_quantity || 0);
                  const warehouseQuantity = Number(whDec?.recommended_quantity || 0);
                  const hasTransferableRecommendation =
                    !!storeDec?.refill_needed && storeQuantity > 0 && warehouseQuantity > 0;
                  const actionDecisions = isManager
                    ? [
                        { type: 'store', label: 'Store', decision: storeDec },
                        { type: 'warehouse', label: 'Warehouse', decision: whDec },
                      ]
                    : isWarehouse
                      ? [{ type: 'warehouse', label: null, decision: whDec }]
                      : [{ type: 'store', label: null, decision: storeDec }];

                  return (
                    <tr 
                      key={job.id} 
                      onClick={() => setSelectedJob(job)}
                      className="hover:bg-slate-50/80 transition cursor-pointer"
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-teal-800">{job.id}</td>
                      {!isWarehouse && <td className="py-3.5 px-4 font-semibold text-slate-800">{job.store_name}</td>}
                      <td className="py-3.5 px-4 font-bold text-slate-900">{job.medicine_name}</td>
                      <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">{job.quantity_sold}</td>
                      
                      {/* Store Agent Decision Column */}
                      {!isWarehouse && <td className="py-3.5 px-4">
                        {storeDec ? (
                          <div className="space-y-0.5">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${storeDec.refill_needed ? 'bg-amber-100 text-amber-800' : 'bg-slate-100 text-slate-700'}`}>
                              {storeDec.refill_needed ? 'Refill Needed' : 'Adequate'}
                            </span>
                            <p className="text-[10px] text-slate-500 line-clamp-1 italic max-w-xs">{storeDec.reasoning}</p>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Waiting for decision</span>
                        )}
                      </td>}

                      {/* Warehouse Agent Decision Column */}
                      <td className="py-3.5 px-4">
                        {whDec ? (
                          <div className="space-y-0.5">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${whDec.refill_needed ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}>
                              {whDec.refill_needed ? 'Refill Needed' : 'No Refill Needed'}
                            </span>
                            {!isWarehouse && <p className="text-[10px] text-slate-500 line-clamp-1 italic max-w-xs">{whDec.reasoning}</p>}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 italic">Waiting for decision</span>
                        )}
                      </td>

                      {/* Recommended Quantity */}
                      {!isWarehouse && <td className="py-3.5 px-4 text-right font-extrabold text-teal-700 text-sm">
                        {storeDec ? `${storeDec.recommended_quantity} units` : '-'}
                      </td>}

                      {/* Job Status */}
                      <td className="py-3.5 px-4">
                        <StatusBadge status={job.status} size="sm" />
                      </td>

                      {/* Created Date */}
                      <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                        {new Date(job.created_at).toLocaleDateString()} {new Date(job.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className={`flex ${isManager ? 'flex-col items-end' : 'items-center justify-end'} gap-2`}>
                          <button
                            onClick={() => setSelectedJob(job)}
                            className="p-1.5 text-slate-400 hover:text-teal-600 rounded-lg hover:bg-slate-100 transition"
                            title="Inspect Agent Decisions"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {actionDecisions.map(({ type, label, decision }) => {
                            const recommendedQuantity = Number(decision?.recommended_quantity);
                            const hasPositiveQuantity =
                              Number.isFinite(recommendedQuantity) && recommendedQuantity > 0;
                            if (!decision || (!hasPositiveQuantity && !decision.human_decision)) return null;
                            const key = `${job.id}:${type}`;
                            const decided = decision.human_decision;
                            return (
                              <div key={type} className="flex items-center justify-end gap-1.5">
                                {label && <span className="text-[10px] font-semibold text-slate-500">{label}</span>}
                                {decided ? (
                                  <span className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase ${
                                    decided === 'accept' ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                                  }`}>
                                    {decided}
                                  </span>
                                ) : hasPositiveQuantity ? (
                                  <>
                                    <button
                                      type="button"
                                      aria-label={`Accept ${label || type} recommendation for job ${job.id}`}
                                      title={`Accept ${label || type} recommendation`}
                                      disabled={processingDecision !== null || !hasTransferableRecommendation}
                                      onClick={() => handleHumanDecision(job, type, 'accept')}
                                      className="rounded-md p-1.5 text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
                                    >
                                      {processingDecision === key ? (
                                        <RotateCw className="h-4 w-4 animate-spin" />
                                      ) : (
                                        <Check className="h-4 w-4" strokeWidth={3} />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Reject ${label || type} recommendation for job ${job.id}`}
                                      title={`Reject ${label || type} recommendation`}
                                      disabled={processingDecision !== null}
                                      onClick={() => handleHumanDecision(job, type, 'reject')}
                                      className="rounded-md p-1.5 text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                    >
                                      <X className="h-4 w-4" strokeWidth={3} />
                                    </button>
                                  </>
                                ) : null}
                              </div>
                            );
                          })}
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Side Panel Drawer */}
      <RefillJobDrawer
        job={selectedJob}
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        onRetry={(jobId) => {
          setSelectedJob(null);
          setRetryModalJob({ id: jobId });
        }}
      />

      {/* Retry Confirmation Modal */}
      <ConfirmationModal
        isOpen={!isWarehouse && !!retryModalJob}
        title="Confirm Refill Job Retry"
        message={`Are you sure you want to retry Refill Job ${retryModalJob?.id}? It will return to pending and can then be evaluated with Run AI Refill Recommendations.`}
        confirmText="Confirm Retry"
        variant="warning"
        isLoading={isRetrying}
        onConfirm={handleExecuteRetry}
        onClose={() => setRetryModalJob(null)}
      />

    </div>
  );
};
