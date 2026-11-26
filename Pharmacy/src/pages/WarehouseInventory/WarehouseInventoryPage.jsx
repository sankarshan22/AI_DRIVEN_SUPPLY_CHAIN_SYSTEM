import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { warehouseService } from '../../services/warehouseService';
import { Search, RotateCw } from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';

export const WarehouseInventoryPage = () => {
  const { user, isWarehouse } = useAuth();

  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadData = async () => {
    setLoading(true);
    try {
      const activeWh = isWarehouse ? user?.warehouse_id : 0;
      const data = await warehouseService.getInventory(activeWh);
      setInventory(data);
    } catch (e) {
      console.error("Warehouse inventory load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [user, isWarehouse]);

  const filteredItems = inventory.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchSearch = item.medicine_name.toLowerCase().includes(q) || String(item.medicine_id).toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Warehouse Bulk Inventory</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Inventory represented by the existing database warehouse location (0)
            {isWarehouse ? `, assigned to ${user?.warehouse_name || 'your account'}` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-xs"
          >
            <RotateCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search bulk medicines..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-sky-500"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
        >
          <option value="ALL">All Stock Levels</option>
          <option value="IN_STOCK">In Stock</option>
          <option value="OUT_OF_STOCK">Out of Stock</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4">Medicine ID</th>
                <th className="py-3 px-4">Medicine Name</th>
                <th className="py-3 px-4 text-right">Available Bulk Qty</th>
                <th className="py-3 px-4">Reserve Status</th>
                <th className="py-3 px-4">Next Batch Expiry</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading warehouse bulk inventories...
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center text-slate-400">
                    No warehouse inventory records match criteria.
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-600">{item.medicine_id}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{item.medicine_name}</td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-sky-800 text-sm">
                      {item.quantity?.toLocaleString()} units
                    </td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {item.expiry_date || 'Not recorded'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
