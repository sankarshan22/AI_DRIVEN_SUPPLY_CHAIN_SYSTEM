import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CalendarClock, RefreshCw, Trash2 } from 'lucide-react';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventoryService';

const getErrorMessage = (error) =>
  error.response?.data?.detail || error.message || 'Unable to complete the request.';

const formatDate = (value) => {
  if (!value) return 'Not recorded';
  const parsedDate = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsedDate.getTime())
    ? value
    : parsedDate.toLocaleDateString();
};

export const NearExpiryPage = () => {
  const { isManager, isStore, isWarehouse } = useAuth();
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setBatches(await inventoryService.getNearExpiryInventory());
    } catch (requestError) {
      setError(getErrorMessage(requestError));
      setBatches([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRemoveBatch = async () => {
    if (!selectedBatch) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await inventoryService.removeNearExpiryBatch(selectedBatch.inventory_id);
      setSelectedBatch(null);
      setSuccess('The inventory batch was removed.');
      await loadData();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setDeleting(false);
    }
  };

  const totalQuantity = batches.reduce(
    (total, batch) => total + Number(batch.quantity || 0),
    0,
  );
  const scopeDescription = isManager
    ? 'All stores and warehouse'
    : isStore
      ? 'Your assigned store'
      : isWarehouse
        ? 'Your assigned warehouse'
        : 'Your authorized inventory';

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-col gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-6 w-6 text-amber-600" />
            <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
              Near Expiry
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Positive-stock batches expiring within 21 days · {scopeDescription}
          </p>
        </div>
        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}
      {success && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {success}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
          <p className="text-sm font-semibold text-amber-800">Near-expiry batches</p>
          <p className="mt-2 text-3xl font-extrabold text-amber-950">
            {loading ? '—' : batches.length.toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-sm font-semibold text-slate-500">Total units in these batches</p>
          <p className="mt-2 text-3xl font-extrabold text-slate-900">
            {loading
              ? '—'
              : totalQuantity.toLocaleString(undefined, { maximumFractionDigits: 2 })}
          </p>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Medicine name</th>
                <th className="px-4 py-3 text-right">Quantity</th>
                <th className="px-4 py-3">Batch ID</th>
                <th className="px-4 py-3">Expiry date</th>
                <th className="px-4 py-3">Location</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Loading near-expiry inventory...
                  </td>
                </tr>
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No positive-stock batches are due to expire in the next 21 days.
                  </td>
                </tr>
              ) : (
                batches.map((batch) => (
                  <tr key={batch.inventory_id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {batch.medicine_name}
                    </td>
                    <td className="px-4 py-3 text-right font-medium text-slate-700">
                      {Number(batch.quantity).toLocaleString(undefined, {
                        maximumFractionDigits: 2,
                      })}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">{batch.batch_id}</td>
                    <td className="px-4 py-3 whitespace-nowrap text-amber-800">
                      {formatDate(batch.expiry_date)}
                    </td>
                    <td className="px-4 py-3 text-slate-600">{batch.location_name}</td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setError('');
                          setSuccess('');
                          setSelectedBatch(batch);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-start gap-2 text-xs text-slate-500">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
        Removing a batch permanently deletes that inventory record; it does not delete the medicine from the catalog.
      </div>

      <ConfirmationModal
        isOpen={Boolean(selectedBatch)}
        title="Remove inventory batch?"
        message={
          selectedBatch
            ? `This permanently removes ${selectedBatch.medicine_name}, batch ${selectedBatch.batch_id} (${selectedBatch.quantity} units), from inventory. The medicine catalog entry will remain.`
            : ''
        }
        confirmText="Remove batch"
        variant="danger"
        isLoading={deleting}
        onConfirm={handleRemoveBatch}
        onClose={() => setSelectedBatch(null)}
      />
    </div>
  );
};
