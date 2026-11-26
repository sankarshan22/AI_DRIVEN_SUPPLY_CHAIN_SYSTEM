import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { salesService } from '../../services/salesService';
import { storeService } from '../../services/storeService';
import { 
  Receipt, 
  Search, 
  Filter, 
  Download, 
  Eye, 
  RotateCw, 
  X,
  Store,
  Pill
} from 'lucide-react';

export const SalesHistoryPage = () => {
  const { user, isStore, isManager } = useAuth();

  const [sales, setSales] = useState([]);
  const [totalSales, setTotalSales] = useState(0);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [activeReceipt, setActiveReceipt] = useState(null);
  const pageSize = 100;

  useEffect(() => {
    if (isManager) {
      storeService.getStores().then(setStores).catch(console.error);
    }
  }, [isManager]);

  const loadSales = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const filters = {};
      if (isStore) filters.store_id = user.store_id;
      else if (storeFilter !== 'ALL') filters.store_id = Number(storeFilter);
      if (searchQuery.trim()) filters.search = searchQuery.trim();
      if (dateFilter) filters.date = dateFilter;
      filters.limit = pageSize;
      filters.offset = (currentPage - 1) * pageSize;

      const page = await salesService.getSalesPage(filters);
      setSales(page.items);
      setTotalSales(page.total);
    } catch (e) {
      console.error("Sales load error:", e);
      setLoadError(e.response?.data?.detail || e.message || 'Could not load sales records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(loadSales, 250);
    return () => window.clearTimeout(timer);
  }, [storeFilter, user, searchQuery, dateFilter, currentPage]);

  const filteredSales = sales;
  const totalPages = Math.ceil(totalSales / pageSize) || 1;

  const exportCSV = async () => {
    setExporting(true);
    try {
      const filters = {};
      if (isStore) filters.store_id = user.store_id;
      else if (storeFilter !== 'ALL') filters.store_id = Number(storeFilter);
      if (searchQuery.trim()) filters.search = searchQuery.trim();
      if (dateFilter) filters.date = dateFilter;
      const file = await salesService.exportSales(filters);
      const url = window.URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = `pharmacy_sales_export_${Date.now()}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      console.error('Sales export failed.', error);
      setLoadError(error.response?.data?.detail || error.message || 'Could not export sales records.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Sales Transaction History</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Complete audit trail of pharmacy dispensing and revenue transactions
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={exportCSV}
            disabled={totalSales === 0 || exporting}
            className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            {exporting ? 'Exporting...' : 'Export CSV'}
          </button>
          <button
            onClick={loadSales}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            maxLength={100}
            placeholder="Search by sale ID, medicine, or store..."
            className="w-full pl-10 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-teal-500"
          />
        </div>

        {!isStore ? (
          <select
            value={storeFilter}
            onChange={(e) => {
              setStoreFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="ALL">All Pharmacy Stores</option>
            {stores.map(s => (
              <option key={s.id} value={s.id}>Store #{s.id} - {s.name}</option>
            ))}
          </select>
        ) : (
          <div className="px-3 py-2 bg-teal-50 border border-teal-200 rounded-xl text-xs font-bold text-teal-900">
            {user?.store_name}
          </div>
        )}

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => {
            setDateFilter(e.target.value);
            setCurrentPage(1);
          }}
          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-hidden"
        />
      </div>

      {loadError && (
        <div role="alert" className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {loadError}
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing {totalSales === 0 ? 0 : (currentPage - 1) * pageSize + 1}
          -{Math.min(currentPage * pageSize, totalSales)} of {totalSales} sales
        </span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
            disabled={currentPage === 1 || loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-50"
          >
            Previous
          </button>
          <span>Page {currentPage} of {totalPages}</span>
          <button
            onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
            disabled={currentPage >= totalPages || loading}
            className="px-3 py-1.5 rounded-lg border border-slate-200 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>

      {/* Sales Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4">Sale ID</th>
                <th className="py-3 px-4">Store</th>
                <th className="py-3 px-4">Medicine</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Unit Price</th>
                <th className="py-3 px-4 text-right">Total Amount</th>
                <th className="py-3 px-4">Date & Time</th>
                <th className="py-3 px-4 text-right">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading sales records...
                  </td>
                </tr>
              ) : filteredSales.length === 0 ? (
                <tr>
                  <td colSpan="8" className="py-12 text-center text-slate-400">
                    No sales records found matching the filter criteria.
                  </td>
                </tr>
              ) : (
                filteredSales.map(sale => (
                  <tr key={sale.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-700">{sale.id}</td>
                    <td className="py-3.5 px-4 font-medium text-slate-800">{sale.store_name || `Store #${sale.store_id}`}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{sale.medicine_name}</td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-slate-700">{sale.quantity}</td>
                    <td className="py-3.5 px-4 text-right text-slate-600">Rs {sale.unit_price?.toFixed(2)}</td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-teal-700 text-sm">
                      Rs {sale.total_amount?.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {new Date(sale.sale_date).toLocaleString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        onClick={() => setActiveReceipt(sale)}
                        className="p-1.5 text-slate-400 hover:text-teal-600 rounded-lg hover:bg-slate-100 transition"
                        title="View Detailed Receipt"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detailed Receipt Modal */}
      {activeReceipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-100 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-teal-600" />
                <h3 className="font-bold text-base text-slate-900">Sale Receipt: {activeReceipt.id}</h3>
              </div>
              <button onClick={() => setActiveReceipt(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 bg-slate-50 rounded-xl p-4 border border-slate-100 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Store:</span>
                <span className="font-semibold text-slate-800">{activeReceipt.store_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Medicine:</span>
                <span className="font-bold text-teal-800">{activeReceipt.medicine_name}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Quantity Sold:</span>
                <span className="font-bold text-slate-900">{activeReceipt.quantity} units</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Unit Price:</span>
                <span className="font-mono text-slate-800">Rs {activeReceipt.unit_price?.toFixed(2)}</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm font-extrabold text-slate-900">
                <span>Total Amount Paid:</span>
                <span className="text-teal-700">Rs {activeReceipt.total_amount?.toFixed(2)}</span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setActiveReceipt(null)}
                className="px-5 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold"
              >
                Close Receipt
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
