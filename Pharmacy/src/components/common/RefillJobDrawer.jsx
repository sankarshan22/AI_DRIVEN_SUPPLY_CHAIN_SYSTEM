import React from 'react';
import { X, Warehouse, Store, AlertCircle, Clock, RotateCw, ArrowRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { StatusBadge } from './StatusBadge';

export const RefillJobDrawer = ({
  job,
  isOpen,
  onClose,
  onRetry,
  isRetrying = false
}) => {
  const { isWarehouse } = useAuth();
  if (!isOpen || !job) return null;

  const decisions = job.decisions || {};
  const storeAgent = decisions.store_agent_decision;
  const warehouseAgent = decisions.warehouse_agent_decision;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/40 backdrop-blur-xs flex justify-end">
      <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col">
        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-200 text-slate-700">
                {job.id}
              </span>
              <StatusBadge status={job.status} />
            </div>
            <h2 className="text-lg font-bold text-slate-900 mt-1">Refill Job Details</h2>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 p-2 rounded-lg hover:bg-slate-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <section className="bg-slate-50 rounded-xl p-4 border border-slate-200/80">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              {isWarehouse ? 'Incoming Warehouse Request' : 'Refill Job Information'}
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              {!isWarehouse && (
                <div>
                  <span className="text-slate-500">Store Facility:</span>
                  <p className="font-medium text-slate-800">{job.store_name || `Store #${job.store_id}`}</p>
                </div>
              )}
              <div>
                <span className="text-slate-500">Medicine:</span>
                <p className="font-semibold text-teal-800">{job.medicine_name || job.medicine_id}</p>
              </div>
              <div>
                <span className="text-slate-500">Sale Quantity:</span>
                <p className="font-bold text-slate-900">{job.quantity_sold} units</p>
              </div>
              <div>
                <span className="text-slate-500">Created:</span>
                <p className="text-slate-700">{new Date(job.created_at).toLocaleString()}</p>
              </div>
              <div>
                <span className="text-slate-500">Attempts:</span>
                <p className="font-medium text-slate-700">{job.attempts}</p>
              </div>
            </div>
          </section>

          {job.status === 'failed' && (
            <section className="bg-rose-50 border border-rose-200 rounded-xl p-4">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-xs font-bold text-rose-800 uppercase tracking-wider">Workflow Failure</h3>
                  <p className="text-xs text-rose-700 mt-1 leading-relaxed">
                    {isWarehouse
                      ? 'The workflow failed. Detailed diagnostics are not available to the warehouse role.'
                      : job.error_message || 'No failure diagnostic was recorded.'}
                  </p>
                  {onRetry && !isWarehouse && (
                    <button
                      onClick={() => onRetry(job.id)}
                      disabled={isRetrying}
                      className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-medium"
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${isRetrying ? 'animate-spin' : ''}`} />
                      {isRetrying ? 'Retrying...' : 'Retry Workflow'}
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}

          {!isWarehouse && (
            <section className="bg-white rounded-xl p-5 border border-teal-200 shadow-xs">
              <div className="flex items-center gap-2 mb-3">
                <Store className="w-4 h-4 text-teal-700" />
                <h3 className="text-sm font-bold text-slate-900">Store Agent Decision</h3>
              </div>
              {storeAgent ? (
                <div className="space-y-3 text-xs">
                  <p>
                    Refill needed:{' '}
                    <strong>{storeAgent.refill_needed ? 'Yes' : 'No'}</strong>
                  </p>
                  <p>
                    Recommended quantity:{' '}
                    <strong>{storeAgent.recommended_quantity ?? 'Not recorded'} units</strong>
                  </p>
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    {storeAgent.reasoning || 'No decision message was recorded.'}
                  </p>
                  <p className="text-[11px] text-slate-400 text-right">
                    Evaluated: {storeAgent.evaluated_at ? new Date(storeAgent.evaluated_at).toLocaleString() : 'Not recorded'}
                  </p>
                </div>
              ) : (
                <div className="py-5 text-center text-slate-400 flex items-center justify-center gap-2 text-xs">
                  <Clock className="w-4 h-4 animate-spin" />
                  Waiting for decision
                </div>
              )}
            </section>
          )}

          <section className="bg-white rounded-xl p-5 border border-sky-200 shadow-xs">
            <div className="flex items-center gap-2 mb-3">
              <Warehouse className="w-4 h-4 text-sky-700" />
              <h3 className="text-sm font-bold text-slate-900">Warehouse Agent Decision</h3>
            </div>
            {warehouseAgent ? (
              <div className="space-y-3 text-xs">
                <p>
                  Refill needed:{' '}
                  <strong>{warehouseAgent.refill_needed ? 'Yes' : 'No'}</strong>
                </p>
                <p>
                  Recorded replenishment quantity:{' '}
                  <strong>{warehouseAgent.recommended_quantity ?? 'Not recorded'} units</strong>
                </p>
                {!isWarehouse && (
                  <p className="text-slate-700 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    {warehouseAgent.reasoning || 'No decision message was recorded.'}
                  </p>
                )}
                <p className="text-[11px] text-slate-400 text-right">
                  Evaluated: {warehouseAgent.evaluated_at ? new Date(warehouseAgent.evaluated_at).toLocaleString() : 'Not recorded'}
                </p>
              </div>
            ) : (
              <div className="py-5 text-center text-slate-400 flex items-center justify-center gap-2 text-xs">
                <Clock className="w-4 h-4 animate-spin" />
                Waiting for decision
              </div>
            )}
          </section>

          <div className="bg-slate-900 text-slate-300 p-4 rounded-xl text-xs flex items-center justify-between">
            <span className="font-mono font-bold text-teal-400">WORKFLOW JOB {job.id}</span>
            <span className="flex items-center gap-2">
              Sale captured <ArrowRight className="w-3 h-3" /> Refill decisions
            </span>
          </div>
        </div>

        <div className="p-4 border-t border-slate-100 bg-slate-50/50 flex justify-end">
          <button onClick={onClose} className="px-5 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-sm font-medium">
            Close Details
          </button>
        </div>
      </div>
    </div>
  );
};
