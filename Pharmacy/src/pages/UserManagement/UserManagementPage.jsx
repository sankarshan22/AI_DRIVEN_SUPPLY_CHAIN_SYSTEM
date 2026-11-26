import React, { useState, useEffect } from 'react';
import { userService } from '../../services/userService';
import { storeService } from '../../services/storeService';
import { 
  Users, 
  Plus, 
  Search, 
  Shield, 
  Store, 
  Warehouse, 
  CheckCircle, 
  XCircle, 
  Edit3, 
  Lock, 
  X,
  UserCheck,
  UserX
} from 'lucide-react';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';

export const UserManagementPage = () => {
  const [users, setUsers] = useState([]);
  const [stores, setStores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [activeUser, setActiveUser] = useState(null);
  const [toggleStatusUser, setToggleStatusUser] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    username: '',
    name: '',
    email: '',
    password: '',
    role: 'STORE',
    store_id: 1,
    warehouse_id: 0,
    status: 'ACTIVE'
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [uList, sList] = await Promise.all([
        userService.getUsers(),
        storeService.getStores()
      ]);
      setUsers(uList);
      setStores(sList);
    } catch (e) {
      console.error("Failed to load users", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredUsers = users.filter(u => {
    const q = searchQuery.toLowerCase();
    const matchSearch = u.username.toLowerCase().includes(q) ||
                        u.name.toLowerCase().includes(q) ||
                        u.email.toLowerCase().includes(q);
    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const handleOpenAdd = () => {
    setFormData({
      username: '',
      name: '',
      email: '',
      password: '',
      role: 'STORE',
      store_id: 1,
      warehouse_id: 0,
      status: 'ACTIVE'
    });
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (user) => {
    setActiveUser(user);
    setFormData({
      username: user.username,
      name: user.name,
      email: user.email,
      role: user.role,
      store_id: user.store_id || 1,
      warehouse_id: user.warehouse_id ?? 0,
      status: user.status
    });
    setIsEditModalOpen(true);
  };

  const handleSaveAdd = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        username: formData.username.trim(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        password: formData.password,
        role: formData.role,
        status: formData.status
      };

      if (formData.role === 'STORE') {
        payload.store_id = Number(formData.store_id);
      } else if (formData.role === 'WAREHOUSE') {
        payload.warehouse_id = 0;
      }

      await userService.createUser(payload);
      setIsAddModalOpen(false);
      await loadData();
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim(),
        role: formData.role,
        status: formData.status
      };

      if (formData.role === 'STORE') {
        payload.store_id = Number(formData.store_id);
      } else if (formData.role === 'WAREHOUSE') {
        payload.warehouse_id = 0;
      }

      await userService.updateUser(activeUser.id, payload);
      setIsEditModalOpen(false);
      await loadData();
    } catch (err) {
      alert("Error: " + err.message);
    }
  };

  const handleToggleStatus = async () => {
    if (!toggleStatusUser) return;
    try {
      await userService.toggleUserStatus(toggleStatusUser.id);
      setToggleStatusUser(null);
      await loadData();
    } catch (err) {
      alert("Error toggling status: " + err.message);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">User & Access Management</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure store-specific and warehouse-specific operator logins and role clearances
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 shadow-sm shadow-teal-600/20"
        >
          <Plus className="w-4 h-4" />
          Add Authorized User
        </button>
      </div>

      {/* Filter and Search */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-center gap-3 justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by username, full name, email..."
            className="w-full pl-10 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-teal-500"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-hidden"
        >
          <option value="ALL">All Roles</option>
          <option value="MANAGER">Managers</option>
          <option value="STORE">Store Operators</option>
          <option value="WAREHOUSE">Warehouse Supervisors</option>
        </select>
      </div>

      {/* User Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-500 uppercase tracking-wider font-semibold text-[11px]">
                <th className="py-3 px-4">User</th>
                <th className="py-3 px-4">Username</th>
                <th className="py-3 px-4">Role Clearance</th>
                <th className="py-3 px-4">Assigned Facility</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Created Date</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    <div className="w-6 h-6 border-2 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                    Loading authorized security users...
                  </td>
                </tr>
              ) : filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-12 text-center text-slate-400">
                    No users matching criteria.
                  </td>
                </tr>
              ) : (
                filteredUsers.map(u => (
                  <tr key={u.id} className="hover:bg-slate-50/80 transition">
                    <td className="py-3.5 px-4">
                      <div>
                        <span className="font-bold text-slate-900 block">{u.name}</span>
                        <span className="text-[11px] text-slate-400">{u.email}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-teal-800">{u.username}</td>
                    <td className="py-3.5 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        u.role === 'MANAGER' ? 'bg-indigo-100 text-indigo-800 border border-indigo-200' :
                        u.role === 'STORE' ? 'bg-teal-100 text-teal-800 border border-teal-200' :
                        'bg-sky-100 text-sky-800 border border-sky-200'
                      }`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 font-medium text-slate-700">
                      {u.role === 'STORE' && (
                        <div className="flex items-center gap-1.5 text-teal-900">
                          <Store className="w-3.5 h-3.5 text-teal-600" />
                          <span>{u.store_name || `Store #${u.store_id}`}</span>
                        </div>
                      )}
                      {u.role === 'WAREHOUSE' && (
                        <div className="flex items-center gap-1.5 text-sky-900">
                          <Warehouse className="w-3.5 h-3.5 text-sky-600" />
                          <span>{u.warehouse_name || `Warehouse #${u.warehouse_id}`}</span>
                        </div>
                      )}
                      {u.role === 'MANAGER' && <span className="text-slate-400 italic">Enterprise Wide (All Facilities)</span>}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                        u.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                      }`}>
                        {u.status === 'ACTIVE' ? <CheckCircle className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                        {u.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 text-[11px]">
                      {new Date(u.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => handleOpenEdit(u)}
                          className="p-1.5 text-slate-400 hover:text-indigo-600 rounded-lg hover:bg-slate-100 transition"
                          title="Edit User"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setToggleStatusUser(u)}
                          className={`p-1.5 rounded-lg transition ${
                            u.status === 'ACTIVE' 
                              ? 'text-slate-400 hover:text-rose-600 hover:bg-rose-50' 
                              : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                          }`}
                          title={u.status === 'ACTIVE' ? 'Deactivate User' : 'Activate User'}
                        >
                          {u.status === 'ACTIVE' ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {(isAddModalOpen || isEditModalOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-100 p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-base text-slate-900">
                {isAddModalOpen ? "Register New Account" : `Edit Account: ${activeUser?.username}`}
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
                <label className="block font-bold text-slate-700 mb-1">Username (Login ID)</label>
                <input
                  type="text"
                  required
                  disabled={isEditModalOpen}
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden focus:border-teal-500 font-mono"
                  placeholder="e.g. s11, w3, m2"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Full Legal Name</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                  placeholder="e.g. Dr. Jane Smith"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Email Address</label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                  placeholder="jane.smith@pharmarefill.com"
                />
              </div>

              {isAddModalOpen && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Temporary Password (minimum 12 characters)</label>
                  <input
                    type="password"
                    required
                    minLength={12}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                    autoComplete="new-password"
                  />
                </div>
              )}

              <div>
                <label className="block font-bold text-slate-700 mb-1">Security Role</label>
                <select
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden"
                >
                  <option value="STORE">STORE (Single Store Scoped)</option>
                  <option value="WAREHOUSE">WAREHOUSE (Distribution Depot Scoped)</option>
                  <option value="MANAGER">MANAGER (Full Enterprise Admin)</option>
                </select>
              </div>

              {/* Dynamic Scope Assignment */}
              {formData.role === 'STORE' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Pharmacy Store</label>
                  <select
                    value={formData.store_id}
                    onChange={(e) => setFormData({ ...formData, store_id: Number(e.target.value) })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:outline-hidden font-medium"
                  >
                    {stores.map(s => (
                      <option key={s.id} value={s.id}>
                        Store #{s.id} - {s.name}
                      </option>
                    ))}
                  </select>
                  <p className="text-[10px] text-teal-600 mt-1">
                    * This user will be strictly authorized to access this store's data only.
                  </p>
                </div>
              )}

              {formData.role === 'WAREHOUSE' && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Assigned Warehouse Facility</label>
                  <select
                    value={formData.warehouse_id}
                    disabled
                    className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg focus:outline-hidden font-medium"
                  >
                    <option value={0}>Warehouse inventory location 0</option>
                  </select>
                  <p className="text-[10px] text-sky-700 mt-1">Only warehouse location 0 exists in the database.</p>
                </div>
              )}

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
                  Save User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toggle Status Confirmation Modal */}
      <ConfirmationModal
        isOpen={!!toggleStatusUser}
        title={`${toggleStatusUser?.status === 'ACTIVE' ? 'Deactivate' : 'Activate'} User Account`}
        message={`Are you sure you want to change the status of ${toggleStatusUser?.username} (${toggleStatusUser?.name}) to ${toggleStatusUser?.status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE'}?`}
        confirmText="Confirm Status Change"
        variant={toggleStatusUser?.status === 'ACTIVE' ? 'danger' : 'primary'}
        onConfirm={handleToggleStatus}
        onClose={() => setToggleStatusUser(null)}
      />

    </div>
  );
};
