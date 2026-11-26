import React, { useState, useEffect } from 'react';
import { storeService } from '../../services/storeService';
import { salesService } from '../../services/salesService';
import { inventoryService } from '../../services/inventoryService';
import { refillService } from '../../services/refillService';
import { 
  Store, 
  MapPin, 
  Phone, 
  User, 
  Pill, 
  TrendingUp, 
  Sparkles, 
  Eye, 
  Edit3, 
  X,
  Search,
  ShoppingCart
} from 'lucide-react';

export const StoreManagementPage = () => {
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Selected Store for Deep Inspection Modal
  const [selectedStore, setSelectedStore] = useState(null);
  const [storeInventory, setStoreInventory] = useState([]);
  const [storeSales, setStoreSales] = useState([]);
  const [totalStoreSales, setTotalStoreSales] = useState(0);
  const [storeRefills, setStoreRefills] = useState([]);
  const [detailTab, setDetailTab] = useState('inventory'); // inventory, sales, refills
  const [detailLoading, setDetailLoading] = useState(false);

  // Edit Store Modal
  const [editStore, setEditStore] = useState(null);
  const [editFormData, setEditFormData] = useState({
    name: '',
    address: '',
    phone: '',
    manager_name: ''
  });

  const loadStores = async () => {
    setLoading(true);
    try {
      const data = await storeService.getStores();
      setStores(data);
    } catch (e) {
      console.error("Failed to load stores", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStores();
  }, []);

  const handleInspectStore = async (store) => {
    setSelectedStore(store);
    setDetailLoading(true);
    try {
      const [inv, salesPage, refills] = await Promise.all([
        inventoryService.getStoreInventory(store.id),
        salesService.getSalesPage({ store_id: store.id, limit: 100 }),
        refillService.getRefillJobs({ store_id: store.id })
      ]);
      setStoreInventory(inv);
      setStoreSales(salesPage.items);
      setTotalStoreSales(salesPage.total);
      setStoreRefills(refills);
    } catch (e) {
      console.error("Failed to load store drill-down", e);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleOpenEdit = (store) => {
    setEditStore(store);
    setEditFormData({
      name: store.name,
      address: store.address,
      phone: store.phone,
      manager_name: store.manager_name
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await storeService.updateStore(editStore.id, editFormData);
      setEditStore(null);
      await loadStores();
    } catch (err) {
      alert("Error updating store: " + err.message);
    }
  };

  const filteredStores = stores.filter(s => {
    const q = searchQuery.toLowerCase();
    return s.name.toLowerCase().includes(q) ||
           s.address.toLowerCase().includes(q) ||
           s.code.toLowerCase().includes(q) ||
           s.manager_name.toLowerCase().includes(q);
  });

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Pharmacy Retail Stores</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enterprise administration of retail locations present in inventory or sales data
          </p>
        </div>

        <div className="relative w-full md:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stores..."
            className="w-full pl-10 pr-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-teal-500 shadow-xs"
          />
        </div>
      </div>

      {/* 10 Stores Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {loading ? (
          <div className="col-span-3 py-16 text-center text-slate-400">
            <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
            Loading store facilities...
          </div>
        ) : (
          filteredStores.map(store => (
            <div 
              key={store.id} 
              className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs hover:border-teal-300 hover:shadow-md transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-100">
                    {store.code} (ID: {store.id})
                  </span>
                  <span className="text-[11px] font-bold text-slate-400 font-mono">
                  </span>
                </div>

                <h3 className="text-base font-bold text-slate-900 mt-2.5">{store.name}</h3>

                <div className="mt-3 space-y-1.5 text-xs text-slate-500">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="truncate">{store.address}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{store.phone}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span className="text-slate-700 font-medium">Lead: {store.manager_name}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => handleInspectStore(store)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold transition flex items-center gap-1.5"
                >
                  <Eye className="w-3.5 h-3.5" />
                  View Store Data
                </button>

                <button
                  onClick={() => handleOpenEdit(store)}
                  className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-50 transition"
                  title="Edit Store Contact"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Store Deep Inspection Modal */}
      {selectedStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-3xl w-full max-h-[85vh] shadow-2xl border border-slate-100 flex flex-col overflow-hidden">
            
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
              <div>
                <span className="text-xs font-mono font-bold text-teal-700">{selectedStore.code}</span>
                <h3 className="text-lg font-bold text-slate-900">{selectedStore.name}</h3>
                <p className="text-xs text-slate-500">{selectedStore.address} • Operator: {selectedStore.manager_name}</p>
              </div>
              <button onClick={() => setSelectedStore(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Sub-Tabs */}
            <div className="px-6 border-b border-slate-100 flex gap-4 text-xs font-bold">
              <button
                onClick={() => setDetailTab('inventory')}
                className={`py-3 border-b-2 transition ${detailTab === 'inventory' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
              >
                Store Inventory ({storeInventory.length})
              </button>
              <button
                onClick={() => setDetailTab('sales')}
                className={`py-3 border-b-2 transition ${detailTab === 'sales' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
              >
                Recent Sales ({storeSales.length} of {totalStoreSales})
              </button>
              <button
                onClick={() => setDetailTab('refills')}
                className={`py-3 border-b-2 transition ${detailTab === 'refills' ? 'border-teal-600 text-teal-700' : 'border-transparent text-slate-400 hover:text-slate-700'}`}
              >
                Refill Jobs ({storeRefills.length})
              </button>
            </div>

            {/* Tab Body */}
            <div className="flex-1 overflow-y-auto p-6">
              {detailLoading ? (
                <div className="py-12 text-center text-slate-400">Loading store records...</div>
              ) : detailTab === 'inventory' ? (
                <div className="space-y-2">
                  {storeInventory.slice(0, 10).map(item => (
                    <div key={item.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{item.medicine_name}</span>
                        <span className="block text-[11px] text-slate-400">{item.tablets_per_strip} tablets per strip</span>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-slate-900 text-sm block">{item.quantity} units</span>
                        <span className={`text-[10px] font-bold ${item.status === 'LOW_STOCK' ? 'text-amber-600' : 'text-emerald-600'}`}>
                          {item.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : detailTab === 'sales' ? (
                <div className="space-y-2">
                  {storeSales.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">No sales recorded at this store yet.</p>
                  ) : (
                    storeSales.map(sale => (
                      <div key={sale.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-slate-700">{sale.id}</span>
                          <span className="block font-semibold text-slate-900">{sale.medicine_name} × {sale.quantity}</span>
                          <span className="text-[10px] text-slate-400">{new Date(sale.sale_date).toLocaleString()}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-extrabold text-teal-700 text-sm block">Rs {sale.total_amount?.toFixed(2)}</span>
                          <span className="text-[10px] text-slate-500 font-mono">Rs {sale.unit_price?.toFixed(2)} per unit</span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {storeRefills.length === 0 ? (
                    <p className="text-xs text-slate-400 text-center py-8">No refill jobs generated for this store yet.</p>
                  ) : (
                    storeRefills.map(job => (
                      <div key={job.id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono font-bold text-teal-800">{job.id}</span>
                          <span className="block font-semibold text-slate-900">{job.medicine_name}</span>
                          <span className="text-[10px] text-slate-400">Sold: {job.quantity_sold} units</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          job.status === 'success' ? 'bg-emerald-100 text-emerald-800' :
                          job.status === 'failed' ? 'bg-rose-100 text-rose-800' :
                          'bg-amber-100 text-amber-800'
                        }`}>
                          {job.status}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>

            <div className="p-4 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setSelectedStore(null)}
                className="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
              >
                Close View
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Edit Store Modal */}
      {editStore && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-100 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">Edit Store: {editStore.name}</h3>
              <button onClick={() => setEditStore(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Store Name</label>
                <input
                  type="text"
                  required
                  value={editFormData.name}
                  onChange={(e) => setEditFormData({ ...editFormData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Street Address</label>
                <input
                  type="text"
                  required
                  value={editFormData.address}
                  onChange={(e) => setEditFormData({ ...editFormData, address: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Phone</label>
                  <input
                    type="text"
                    required
                    value={editFormData.phone}
                    onChange={(e) => setEditFormData({ ...editFormData, phone: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Lead Pharmacist</label>
                  <input
                    type="text"
                    required
                    value={editFormData.manager_name}
                    onChange={(e) => setEditFormData({ ...editFormData, manager_name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                  />
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditStore(null)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-bold"
                >
                  Save Store
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
