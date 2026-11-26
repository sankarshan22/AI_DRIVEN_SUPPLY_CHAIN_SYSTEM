import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventoryService';
import { salesService } from '../../services/salesService';
import { storeService } from '../../services/storeService';
import { refillService } from '../../services/refillService';
import { 
  Search, 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  CreditCard, 
  CheckCircle, 
  AlertCircle, 
  Pill, 
  Clock, 
  Sparkles, 
  Store, 
  RotateCw,
  ExternalLink
} from 'lucide-react';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Link } from 'react-router-dom';

export const SalesPage = () => {
  const { user, isStore, isManager } = useAuth();

  // Store selection (locked for STORE users; selectable for Manager)
  const [selectedStoreId, setSelectedStoreId] = useState(() => {
    return isStore ? user?.store_id : null;
  });

  const [stores, setStores] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);

  // Shopping Cart state
  const [cart, setCart] = useState([]);

  // Sale Submission and Confirmation Modal
  const [submitting, setSubmitting] = useState(false);
  const [saleResult, setSaleResult] = useState(null);
  const [liveJobStatus, setLiveJobStatus] = useState(null);
  const cartRef = useRef(null);

  // Load stores and inventory
  useEffect(() => {
    const fetchInitialData = async () => {
      try {
        if (isManager) {
          const storeList = await storeService.getStores();
          setStores(storeList);
          setSelectedStoreId((current) => current || storeList[0]?.id || null);
        }
      } catch (e) {
        console.error("Failed to load stores", e);
      }
    };
    fetchInitialData();
  }, [isManager]);

  const loadStoreInventory = async () => {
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
      console.error("Failed to load store inventory", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStoreInventory();
  }, [selectedStoreId, user]);

  // Poll the created job's status; sales do not start the agent workflow.
  useEffect(() => {
    if (!saleResult || !saleResult.jobs?.[0]?.id) return;
    const targetJobId = saleResult.jobs[0].id;

    const unsubscribe = refillService.subscribe(({ job, decision }) => {
      if (job && job.id === targetJobId) {
        setLiveJobStatus({
          status: job.status,
          decision: decision,
          updated_at: job.updated_at
        });
      }
    });

    return () => unsubscribe();
  }, [saleResult]);

  // Filtered Medicines
  const filteredInventory = inventory.filter(item => {
    const matchesSearch = 
      item.medicine_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(item.medicine_id).toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  // Cart operations
  const addToCart = (med) => {
    if (med.quantity <= 0) return;

    setCart(prev => {
      const existing = prev.find(item => item.medicine_id === med.medicine_id);
      if (existing) {
        if (existing.quantity >= med.quantity) {
          alert(`Cannot add more than available store stock (${med.quantity} units).`);
          return prev;
        }
        return prev.map(item =>
          item.medicine_id === med.medicine_id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, {
        medicine_id: med.medicine_id,
        medicine_name: med.medicine_name,
        unit_price: med.unit_price,
        maxStock: med.quantity,
        quantity: 1,
      }];
    });
  };

  const updateQuantity = (medId, delta) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.medicine_id === medId) {
          const newQty = item.quantity + delta;
          if (newQty <= 0) return null;
          if (newQty > item.maxStock) {
            alert(`Stock limit reached for ${item.medicine_name} (${item.maxStock} max).`);
            return item;
          }
          return { ...item, quantity: newQty };
        }
        return item;
      }).filter(Boolean);
    });
  };

  const removeFromCart = (medId) => {
    setCart(prev => prev.filter(item => item.medicine_id !== medId));
  };

  const cartSubtotal = cart.reduce((acc, item) => acc + (item.quantity * item.unit_price), 0);
  const cartTotal = cartSubtotal;
  const totalItemsCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  // Place Sale Handler
  const handlePlaceSale = async () => {
    if (cart.length === 0) {
      alert("Please add at least one medicine to the cart.");
      return;
    }

    const effectiveStore = isStore ? user.store_id : selectedStoreId;
    if (!effectiveStore) {
      alert("Store identifier is missing.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        ...(isManager ? { store_id: Number(effectiveStore) } : {}),
        items: cart.map(item => ({
          medicine_id: item.medicine_id,
          quantity: item.quantity
        }))
      };

      const result = await salesService.createSale(payload);
      setSaleResult(result);
      setLiveJobStatus({ status: 'pending' });
      setCart([]);
      await loadStoreInventory();
    } catch (err) {
      alert("Error placing sale: " + (err.response?.data?.detail || err.message));
    } finally {
      setSubmitting(false);
    }
  };

  const activeStoreName = stores.find(s => Number(s.id) === Number(isStore ? user?.store_id : selectedStoreId))?.name || `Store #${selectedStoreId}`;

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Medicine Point of Sale (POS)</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Dispense medications and capture sales transactions
          </p>
        </div>

        {/* Store Scope Badge or Manager Switcher */}
        <div className="flex items-center gap-2">
          {isStore ? (
            <div className="flex items-center gap-2 bg-teal-50 border border-teal-200 px-3.5 py-1.5 rounded-xl text-xs">
              <Store className="w-4 h-4 text-teal-600" />
              <span className="text-slate-600">Dispensing Store:</span>
              <span className="font-bold text-teal-900">{user?.store_name || `Store #${user?.store_id}`}</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 bg-white border border-slate-200 px-3 py-1.5 rounded-xl text-xs shadow-xs">
              <Store className="w-4 h-4 text-slate-500" />
              <span className="text-slate-500 font-medium">Select Store POS:</span>
              <select
                value={selectedStoreId ?? ''}
                onChange={(e) => setSelectedStoreId(Number(e.target.value))}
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
        </div>
      </div>

      {cart.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between gap-3 rounded-xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-900"
        >
          <div className="flex items-center gap-2 font-semibold">
            <ShoppingCart className="h-4 w-4" />
            <span>
              {totalItemsCount} item(s) in this sale · Rs {cartTotal.toFixed(2)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })}
            className="shrink-0 font-bold text-teal-700 hover:underline"
          >
            View cart
          </button>
        </div>
      )}

      {/* Main 2-Column POS Layout */}
      <div className="grid grid-cols-1 min-[900px]:grid-cols-12 gap-6 items-start">
        
        {/* Left: Medicine Catalog & Selection (7 cols) */}
        <div className="min-[900px]:col-span-7 space-y-4">
          
          {/* Search & Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs space-y-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search medicines by name or ID..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500 transition"
              />
            </div>

          </div>

          {/* Medicines Grid */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-3 max-h-[620px] overflow-y-auto pr-1">
            {loading ? (
              <div className="col-span-2 py-16 text-center text-slate-400">
                <div className="w-8 h-8 border-3 border-teal-600 border-t-transparent rounded-full animate-spin mx-auto mb-2"></div>
                <p className="text-xs">Loading available store formulary...</p>
              </div>
            ) : filteredInventory.length === 0 ? (
              <div className="col-span-2 py-16 text-center text-slate-400 bg-white rounded-2xl border border-dashed border-slate-200">
                <Pill className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No medicines found</p>
                <p className="text-[11px] text-slate-400 mt-0.5">Try adjusting your search.</p>
              </div>
            ) : (
              filteredInventory.map(med => {
                const isOutOfStock = med.quantity <= 0;
                return (
                  <div
                    key={med.medicine_id}
                    className={`bg-white rounded-xl p-4 border transition flex flex-col justify-between shadow-2xs ${
                      isOutOfStock 
                        ? 'border-slate-200 opacity-60 bg-slate-50/50' 
                        : 'border-slate-200/90 hover:border-teal-400 hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[10px] font-mono font-bold text-slate-400">{med.medicine_id}</span>
                          <h4 className="text-xs font-bold text-slate-900 line-clamp-1">{med.medicine_name}</h4>
                        </div>
                        <StatusBadge status={med.status} size="sm" />
                      </div>

                      <div className="mt-2.5 flex items-center gap-2 text-[11px] text-slate-500">
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                          {med.tablets_per_strip} tablets per strip
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Unit Price</span>
                        <span className="text-sm font-extrabold text-slate-900">Rs {med.unit_price?.toFixed(2)}</span>
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 block">Store Stock</span>
                        <span className={`text-xs font-bold ${isOutOfStock ? 'text-rose-600' : 'text-slate-700'}`}>
                          {med.quantity} units
                        </span>
                      </div>

                      <button
                        onClick={() => addToCart(med)}
                        disabled={isOutOfStock}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${
                          isOutOfStock
                            ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                            : 'bg-teal-600 hover:bg-teal-700 text-white shadow-xs'
                        }`}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

        </div>

        {/* Right: Shopping Cart & Checkout (5 cols) */}
        <div
          ref={cartRef}
          className="min-[900px]:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col justify-between"
        >
          
          <div>
            {/* Cart Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                  <ShoppingCart className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Current Sale Order</h3>
                  <p className="text-[11px] text-slate-400">{totalItemsCount} item(s) selected</p>
                </div>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => setCart([])}
                  className="text-[11px] text-rose-600 hover:underline flex items-center gap-1 font-medium"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear Cart
                </button>
              )}
            </div>

            {/* Cart Items List */}
            <div className="mt-4 space-y-3 max-h-72 overflow-y-auto pr-1">
              {cart.length === 0 ? (
                <div className="py-12 text-center text-slate-400">
                  <ShoppingCart className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                  <p className="text-xs font-semibold text-slate-600">The cart is currently empty</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">Select medications from the formulary catalog</p>
                </div>
              ) : (
                cart.map(item => (
                  <div key={item.medicine_id} className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">{item.medicine_name}</p>
                      <p className="text-[11px] text-slate-500">
                        Rs {item.unit_price.toFixed(2)} × {item.quantity} = <span className="font-bold text-slate-800">Rs {(item.quantity * item.unit_price).toFixed(2)}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center border border-slate-200 rounded-lg bg-white overflow-hidden">
                        <button
                          onClick={() => updateQuantity(item.medicine_id, -1)}
                          className="p-1 hover:bg-slate-100 text-slate-600"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="px-2 text-xs font-bold text-slate-800">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.medicine_id, 1)}
                          className="p-1 hover:bg-slate-100 text-slate-600"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <button
                        onClick={() => removeFromCart(item.medicine_id)}
                        className="text-slate-400 hover:text-rose-600 p-1 rounded"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

          </div>

          {/* Cart Pricing Summary & Action */}
          <div className="mt-5 pt-4 border-t border-slate-100 space-y-2 text-xs">
            <div className="flex justify-between text-slate-500">
              <span>Subtotal:</span>
              <span className="font-semibold text-slate-800">Rs {cartSubtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-slate-900 pt-2 border-t border-slate-100">
              <span>Final Total:</span>
              <span className="text-teal-700">Rs {cartTotal.toFixed(2)}</span>
            </div>

            {/* Place Sale Button */}
            <button
              onClick={handlePlaceSale}
              disabled={submitting || cart.length === 0}
              className="w-full mt-4 py-3 bg-teal-600 hover:bg-teal-700 active:bg-teal-800 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg shadow-teal-600/20 transition flex items-center justify-center gap-2 text-sm"
            >
              {submitting ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  <span>Recording Sale...</span>
                </>
              ) : (
                <>
                  <CreditCard className="w-4 h-4" />
                  <span>Complete Sale</span>
                </>
              )}
            </button>
            <p className="text-[10px] text-center text-slate-400 mt-1">
              Completing a sale creates a pending refill job. Run AI recommendations separately from the recommendations page.
            </p>
          </div>

        </div>

      </div>

      {/* Sale Confirmation & Pending Refill Job Modal */}
      {saleResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-slate-100 overflow-hidden">
            <div className="p-6">
              
              <div className="flex items-center gap-3 text-emerald-600 pb-3 border-b border-slate-100">
                <CheckCircle className="w-7 h-7" />
                <div>
                  <h3 className="font-bold text-lg text-slate-900">Sale Transaction Confirmed!</h3>
                  <p className="text-xs text-slate-500">Sale record persisted into database</p>
                </div>
              </div>

              <div className="mt-4 bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-500">Sale Identifier:</span>
                  <span className="font-mono font-bold text-slate-800">{saleResult.sales?.[0]?.id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Store Facility:</span>
                  <span className="font-semibold text-slate-800">{activeStoreName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Total Billed:</span>
                  <span className="font-bold text-teal-700">
                    Rs {saleResult.sales?.reduce((sum, sale) => sum + sale.total_amount, 0).toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Pending refill job status */}
              <div className="mt-5 p-4 rounded-xl border border-teal-200 bg-teal-50/50">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-teal-600" />
                    <h4 className="text-xs font-bold text-teal-900 uppercase tracking-wider">
                      {saleResult.jobs?.length} Refill Job(s) Created
                    </h4>
                  </div>
                  <span className="font-mono text-xs font-bold text-teal-800">
                    {saleResult.jobs?.[0]?.id}
                  </span>
                </div>

                <p className="text-xs text-slate-600 mb-3 leading-relaxed">
                  A <code className="font-mono text-slate-800">refill_jobs</code> entry was created with pending status. AI agents have not run; open AI Refill Recommendations and click “Run AI Refill Recommendations” to start them.
                </p>

                <div className="p-3 bg-white rounded-lg border border-teal-100 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    {liveJobStatus?.status === 'pending' && <Clock className="w-4 h-4 text-amber-500" />}
                    {liveJobStatus?.status === 'in_progress' && <RotateCw className="w-4 h-4 text-blue-500 animate-spin" />}
                    {liveJobStatus?.status === 'success' && <CheckCircle className="w-4 h-4 text-emerald-500" />}
                    {liveJobStatus?.status === 'failed' && <AlertCircle className="w-4 h-4 text-rose-500" />}
                    <span className="font-semibold capitalize text-slate-800">
                      Status: {liveJobStatus?.status || 'Pending'}
                    </span>
                  </div>
                  <StatusBadge status={liveJobStatus?.status || 'pending'} size="sm" />
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between pt-2">
                <Link
                  to="/refills"
                  className="text-xs text-teal-600 font-semibold hover:underline flex items-center gap-1"
                >
                  View in Refill Recommendations <ExternalLink className="w-3.5 h-3.5" />
                </Link>

                <button
                  onClick={() => setSaleResult(null)}
                  className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold transition"
                >
                  Close & New Sale
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};
