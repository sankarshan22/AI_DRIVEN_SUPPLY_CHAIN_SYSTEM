import React, { useState, useEffect } from 'react';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventoryService';
import { medicineService } from '../../services/medicineService';
import { storeService } from '../../services/storeService';
import { 
  Pill, 
  Search, 
  Filter, 
  Plus, 
  Edit3, 
  Trash2, 
  Eye, 
  Store, 
  AlertTriangle, 
  CheckCircle, 
  ArrowUpDown, 
  ChevronLeft, 
  ChevronRight,
  X
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const MedicineInventoryPage = () => {
  const { user, isStore, isManager } = useAuth();

  const [selectedStoreId, setSelectedStoreId] = useState(() => isStore ? user?.store_id : null);
  const [stores, setStores] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [sortField, setSortField] = useState('medicine_name');
  const [sortAsc, setSortAsc] = useState(true);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [deleteModalItem, setDeleteModalItem] = useState(null);
  const [activeItem, setActiveItem] = useState(null);

  // Add/Edit Form State
  const [formData, setFormData] = useState({
    name: '',
    unit_price: '',
    tablets_per_strip: ''
  });

  useEffect(() => {
    if (isManager) {
      storeService.getStores().then((storeList) => {
        setStores(storeList);
        setSelectedStoreId((current) => current || storeList[0]?.id || null);
      }).catch(console.error);
    }
  }, [isManager]);

  const loadData = async () => {
    const activeStore = isStore ? user?.store_id : selectedStoreId;
    if (!activeStore) {
      setInventory([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const data = await inventoryService.getStoreInventory(activeStore);
      setInventory(data);
    } catch (e) {
      console.error("Failed to fetch inventory", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [selectedStoreId, user]);

  // Sorting & Filtering
  const filteredItems = inventory.filter(item => {
    const q = searchQuery.toLowerCase();
    const matchSearch = item.medicine_name.toLowerCase().includes(q) || 
                        String(item.medicine_id).toLowerCase().includes(q);
    const matchStatus = statusFilter === 'ALL' || item.status === statusFilter;
    return matchSearch && matchStatus;
  }).sort((a, b) => {
    let valA = a[sortField];
    let valB = b[sortField];
    if (typeof valA === 'string') {
      valA = valA.toLowerCase();
      valB = (valB || '').toLowerCase();
    }
    if (valA < valB) return sortAsc ? -1 : 1;
    if (valA > valB) return sortAsc ? 1 : -1;
    return 0;
  });

  // Paginated records
  const totalPages = Math.ceil(filteredItems.length / pageSize) || 1;
  const paginatedItems = filteredItems.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleOpenAdd = () => {
    setFormData({
      name: '',
      unit_price: '',
      tablets_per_strip: ''
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (item) => {
    setActiveItem(item);
    setFormData({
      name: item.medicine_name,
      unit_price: item.unit_price || 0,
      tablets_per_strip: item.tablets_per_strip
    });
    setIsEditModalOpen(true);
  };

  const handleSaveAdd = async (e) => {
    e.preventDefault();
    try {
      await medicineService.addMedicine({
        medicine_name: formData.name.trim(),
        unit_price: Number(formData.unit_price),
        tablets_per_strip: Number(formData.tablets_per_strip)
      });
      setIsAddModalOpen(false);
      await loadData();
    } catch (err) {
      alert("Error adding medicine: " + err.message);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await medicineService.updateMedicine(activeItem.medicine_id, {
        medicine_name: formData.name.trim(),
        unit_price: Number(formData.unit_price),
        tablets_per_strip: Number(formData.tablets_per_strip)
      });
      setIsEditModalOpen(false);
      await loadData();
    } catch (err) {
      alert("Error updating medicine: " + err.message);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteModalItem) return;
    try {
      await medicineService.deleteMedicine(deleteModalItem.medicine_id);
      setDeleteModalItem(null);
      await loadData();
    } catch (err) {
      alert("Error deleting medicine: " + err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Medicine Inventory</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {isStore 
              ? `Formulary inventory strictly scoped to ${user?.store_name || `Store #${user?.store_id}`}` 
              : "Medicine formulary and available store stock"}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {/* Store Switcher for Manager */}
          {isManager && (
            <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-xs text-xs">
              <Store className="w-4 h-4 text-slate-500" />
              <span className="text-slate-500 font-medium">Store:</span>
              <select
                value={selectedStoreId ?? ''}
                onChange={(e) => {
                  setSelectedStoreId(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="font-bold text-slate-800 bg-transparent focus:outline-hidden cursor-pointer"
              >
                {stores.map(s => (
                  <option key={s.id} value={s.id}>
                    Store #{s.id} - {s.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isManager && (
            <button
              onClick={handleOpenAdd}
              className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm shadow-teal-600/20"
            >
              <Plus className="w-4 h-4" />
              Add Medicine
            </button>
          )}
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
            placeholder="Search by medicine name or ID..."
            className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-teal-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
            className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
          >
            <option value="ALL">All Stock Statuses</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
          </select>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('medicine_id')}>
                  <div className="flex items-center gap-1">Medicine ID <ArrowUpDown className="w-3 h-3" /></div>
                </th>
                <th className="py-3 px-4 cursor-pointer" onClick={() => handleSort('medicine_name')}>
                  <div className="flex items-center gap-1">Medicine Name <ArrowUpDown className="w-3 h-3" /></div>
                </th>
                <th className="py-3 px-4 text-right cursor-pointer" onClick={() => handleSort('quantity')}>
                  <div className="flex items-center justify-end gap-1">Available Qty <ArrowUpDown className="w-3 h-3" /></div>
                </th>
                <th className="py-3 px-4 text-right">Tablets per Strip</th>
                <th className="py-3 px-4 text-right">Unit Price</th>
                <th className="py-3 px-4">Stock Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading store inventory records...
                  </td>
                </tr>
              ) : paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    No medicine inventory records match the current filter.
                  </td>
                </tr>
              ) : (
                paginatedItems.map(item => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-600">{item.medicine_id}</td>
                    <td className="py-3.5 px-4 font-bold text-slate-900">{item.medicine_name}</td>
                    <td className="py-3.5 px-4 text-right font-extrabold text-slate-900 text-sm">
                      {item.quantity}
                    </td>
                    <td className="py-3.5 px-4 text-right text-slate-500">{item.tablets_per_strip}</td>
                    <td className="py-3.5 px-4 text-right font-semibold text-slate-800">Rs {item.unit_price?.toFixed(2)}</td>
                    <td className="py-3.5 px-4">
                      <StatusBadge status={item.status} size="sm" />
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => { setActiveItem(item); setIsDetailModalOpen(true); }}
                          className="p-1.5 text-slate-400 hover:text-teal-600 rounded-lg hover:bg-slate-100 transition"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {isManager && (
                          <>
                            <button
                              onClick={() => handleOpenEdit(item)}
                              className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition"
                              title="Edit Medicine"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteModalItem(item)}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-slate-100 transition"
                              title="Delete Formulary"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Bar */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing {filteredItems.length === 0 ? 0 : (currentPage - 1) * pageSize + 1} to {Math.min(currentPage * pageSize, filteredItems.length)} of {filteredItems.length} items
          </span>

          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="font-bold text-slate-800 px-2">Page {currentPage} of {totalPages}</span>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Medicine Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h3 className="font-bold text-base text-slate-900">
                  {isAddModalOpen ? "Add New Formulary Medicine" : `Edit Medicine: ${activeItem?.medicine_id}`}
                </h3>
                <button 
                  onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                  className="text-slate-400 hover:text-slate-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={isAddModalOpen ? handleSaveAdd : handleSaveEdit} className="mt-4 space-y-3 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Medicine Name</label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-teal-500"
                    placeholder="Enter medicine name"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Unit Price (Rs)</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={formData.unit_price}
                      onChange={(e) => setFormData({ ...formData, unit_price: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Tablets per Strip</label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={formData.tablets_per_strip}
                      onChange={(e) => setFormData({ ...formData, tablets_per_strip: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                    />
                  </div>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => { setIsAddModalOpen(false); setIsEditModalOpen(false); }}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg font-bold"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* View Medicine Details Modal */}
      {isDetailModalOpen && activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-100 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-teal-600" />
                <h3 className="font-bold text-base text-slate-900">{activeItem.medicine_name}</h3>
              </div>
              <button onClick={() => setIsDetailModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-2.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Medicine ID:</span>
                <span className="font-mono font-bold text-slate-800">{activeItem.medicine_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Available Store Stock:</span>
                <span className="font-extrabold text-teal-700 text-sm">{activeItem.quantity} units</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tablets per Strip:</span>
                <span className="font-semibold text-slate-800">{activeItem.tablets_per_strip}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Retail Unit Price:</span>
                <span className="font-bold text-slate-900">Rs {activeItem.unit_price?.toFixed(2)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Next Batch Expiry:</span>
                <span className="text-slate-700">{activeItem.expiry_date}</span>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="px-5 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!deleteModalItem}
        title="Delete Medicine from Formulary"
        message={`Are you sure you want to delete ${deleteModalItem?.medicine_name} (${deleteModalItem?.medicine_id})? This will deactivate the record from all store inventory listings.`}
        confirmText="Delete Medicine"
        variant="danger"
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteModalItem(null)}
      />

    </div>
  );
};
