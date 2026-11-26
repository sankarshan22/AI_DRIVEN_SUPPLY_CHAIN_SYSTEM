import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { inventoryService } from '../../services/inventoryService';
import { dashboardService } from '../../services/dashboardService';
import { refillService } from '../../services/refillService';
import { 
  Store, 
  Pill, 
  ShoppingCart, 
  AlertTriangle, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Sparkles, 
  Plus, 
  ArrowRight,
  TrendingUp,
  PackageCheck
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { RefillJobDrawer } from '../../components/common/RefillJobDrawer';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from 'recharts';

export const StoreDashboard = () => {
  const { user } = useAuth();
  const storeId = user?.store_id;
  const storeName = user?.store_name || `Store #${storeId}`;

  const [loading, setLoading] = useState(true);
  const [inventory, setInventory] = useState([]);
  const [salesSummary, setSalesSummary] = useState(null);
  const [salesTrend, setSalesTrend] = useState([]);
  const [refillJobs, setRefillJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invData, summaryData, trendData, jobsData] = await Promise.all([
        inventoryService.getStoreInventory(storeId),
        dashboardService.getSummary(),
        dashboardService.getSalesTrend({ days: 7 }),
        refillService.getRefillJobs({ store_id: storeId })
      ]);
      setInventory(invData);
      setSalesSummary(summaryData);
      setSalesTrend(trendData);
      setRefillJobs(jobsData);
    } catch (e) {
      console.error("Store dashboard load error", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const unsub = refillService.subscribe(() => {
      loadData();
    });
    return () => unsub();
  }, [storeId]);

  // Store Specific Metrics
  const totalStockUnits = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const outOfStockCount = inventory.filter(i => i.status === 'OUT_OF_STOCK').length;
  const storeTotalSales = salesSummary?.sales_revenue || 0;
  const storeTransactionCount = salesSummary?.sales_count || 0;
  const pendingJobs = refillJobs.filter(j => j.status === 'pending' || j.status === 'in_progress').length;
  const successJobs = refillJobs.filter(j => j.status === 'success').length;
  const failedJobs = refillJobs.filter(j => j.status === 'failed').length;

  // Chart data: daily consumption
  const trendByDay = new Map(salesTrend.map((day) => [day.day, day]));
  const consumptionData = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const units = trendByDay.get(key)?.units || 0;
    return { name: date.toLocaleDateString(undefined, { weekday: 'short' }), units };
  });

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Top Identity Banner (EXPLICIT PROMPT REQUIREMENT) */}
      <div className="bg-gradient-to-r from-teal-800 to-slate-900 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-1 rounded-md bg-teal-500/20 text-teal-300 font-mono text-xs font-bold border border-teal-400/30">
              STORE PORTAL #{storeId}
            </span>
            <span className="text-xs text-slate-300 font-medium">Logged in as: <strong className="text-white font-mono">{user?.username}</strong></span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{storeName}</h1>
          <p className="text-xs text-slate-300 mt-1">
            Autonomous inventory tracking & AI-driven medicine replenishment console
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/sales"
            className="px-4 py-2.5 bg-teal-500 hover:bg-teal-400 text-slate-900 font-bold rounded-xl text-xs transition shadow-lg shadow-teal-500/20 flex items-center gap-2"
          >
            <ShoppingCart className="w-4 h-4" />
            Open Point of Sale
          </Link>
        </div>
      </div>

      {/* KPI Statistic Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Store Inventory"
          value={totalStockUnits.toFixed(2)}
          subtitle="Available units on shelves"
          icon={Pill}
          color="teal"
        />
        <StatCard
          title="Store Sales"
          value={`Rs ${storeTotalSales.toFixed(2)}`}
          subtitle={`${storeTransactionCount} transactions recorded`}
          icon={ShoppingCart}
          color="green"
        />
        <StatCard
          title="Out of Stock Medicines"
          value={outOfStockCount}
          subtitle="No recorded units available"
          icon={AlertTriangle}
          color={outOfStockCount > 0 ? "rose" : "teal"}
        />
        <StatCard
          title="Active Refill Jobs"
          value={pendingJobs}
          subtitle={`${successJobs} completed`}
          icon={Sparkles}
          color="blue"
        />
      </div>

      {/* Store Agent Recommendations & Consumption Trends */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Store Agent Recommendations (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Store Agent Recommendations</h3>
                <p className="text-xs text-slate-500">Autonomous safety threshold evaluation for this store</p>
              </div>
            </div>
            <Link to="/refills" className="text-xs text-teal-600 font-bold hover:underline">
              View All
            </Link>
          </div>

          <div className="space-y-3">
            {refillJobs.length === 0 ? (
              <div className="py-12 text-center text-slate-400">
                <PackageCheck className="w-8 h-8 mx-auto text-slate-300 mb-2" />
                <p className="text-xs font-semibold text-slate-600">No active refill recommendations</p>
                <p className="text-[11px] text-slate-400">Place a sale to trigger the Store Agent</p>
              </div>
            ) : (
              refillJobs.slice(0, 4).map(job => {
                const decision = job.decisions?.store_agent_decision;
                return (
                  <div
                    key={job.id}
                    onClick={() => setSelectedJob(job)}
                    className="p-3.5 rounded-xl border border-slate-100 hover:border-teal-200 bg-slate-50/60 hover:bg-white transition cursor-pointer flex flex-col justify-between shadow-2xs"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-700">{job.id}</span>
                        <span className="text-xs font-bold text-slate-900">{job.medicine_name}</span>
                      </div>
                      <StatusBadge status={job.status} size="sm" />
                    </div>

                    <p className="text-xs text-slate-600 mt-2 line-clamp-2 italic">
                      "{decision ? decision.reasoning : 'Store Agent is monitoring post-sale inventory consumption...'}"
                    </p>

                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Recommendation: <strong className="text-teal-700">{decision?.recommended_quantity || 0} units</strong></span>
                      <span className="text-slate-400">{new Date(job.created_at).toLocaleTimeString()}</span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Weekly Consumption Chart (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">Medicine Dispensing Velocity</h3>
            <p className="text-xs text-slate-500">Units sold across recent days at {storeName}</p>
          </div>

          <div className="h-56 my-auto">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={consumptionData}>
                <XAxis dataKey="name" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} />
                <Tooltip 
                  formatter={(v) => [`${v} units`, 'Dispensed']}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="units" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Sales shown: <strong className="text-slate-800">Last 7 days</strong></span>
            <Link to="/inventory" className="text-teal-600 font-bold hover:underline flex items-center gap-1">
              Store Stock <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

      </div>

      {/* Out-of-stock medicines at this store */}
      <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h3 className="text-sm font-bold text-slate-900">Medicines with No Recorded Stock</h3>
          </div>
          <Link to="/inventory" className="text-xs text-teal-600 font-bold hover:underline">
            Manage Store Stock
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {inventory.filter(i => i.status === 'OUT_OF_STOCK').slice(0, 3).map(item => (
            <div key={item.id} className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-900">{item.medicine_name}</p>
                <p className="text-[11px] text-slate-500">
                  Stock: <strong className="text-rose-600">{item.quantity} units</strong>
                </p>
              </div>
              <StatusBadge status={item.status} size="sm" />
            </div>
          ))}
          {inventory.filter(i => i.status === 'OUT_OF_STOCK').length === 0 && (
            <div className="col-span-3 py-6 text-center text-slate-400 text-xs font-medium">
              All listed medicines have recorded stock.
            </div>
          )}
        </div>
      </div>

      {/* Refill Drawer */}
      <RefillJobDrawer
        job={selectedJob}
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
      />

    </div>
  );
};
