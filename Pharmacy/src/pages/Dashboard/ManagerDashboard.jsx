import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Pill, 
  Store, 
  Warehouse, 
  IndianRupee,
  AlertTriangle, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  TrendingUp, 
  RefreshCw,
  Sparkles,
  ArrowRight
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { RefillJobDrawer } from '../../components/common/RefillJobDrawer';
import { ConfirmationModal } from '../../components/common/ConfirmationModal';
import { dashboardService } from '../../services/dashboardService';
import { refillService } from '../../services/refillService';
import { storeService } from '../../services/storeService';
import { medicineService } from '../../services/medicineService';
import { warehouseService } from '../../services/warehouseService';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

export const ManagerDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [salesSummary, setSalesSummary] = useState(null);
  const [salesTrend, setSalesTrend] = useState([]);
  const [storeSales, setStoreSales] = useState([]);
  const [refillJobs, setRefillJobs] = useState([]);
  const [stores, setStores] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [warehouseInventory, setWarehouseInventory] = useState([]);
  const [selectedStoreFilter, setSelectedStoreFilter] = useState('ALL');

  // Refill Drawer & Retry modal states
  const [selectedJob, setSelectedJob] = useState(null);
  const [retryModalJob, setRetryModalJob] = useState(null);
  const [isRetrying, setIsRetrying] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const storeScope = selectedStoreFilter === 'ALL'
        ? {}
        : { store_id: Number(selectedStoreFilter) };
      const [jobsData, storesData, medsData, warehouseData, summaryData, trendData, storeSalesData] = await Promise.all([
        refillService.getRefillJobs(),
        storeService.getStores(),
        medicineService.getMedicines(),
        warehouseService.getInventory(0),
        dashboardService.getSummary(storeScope),
        dashboardService.getSalesTrend({ days: 7, ...storeScope }),
        dashboardService.getStoreSales()
      ]);
      setRefillJobs(jobsData);
      setStores(storesData);
      setMedicines(medsData);
      setWarehouseInventory(warehouseData);
      setSalesSummary(summaryData);
      setSalesTrend(trendData);
      setStoreSales(storeSalesData);
    } catch (e) {
      console.error("Dashboard data load error:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // Poll for refill job status changes.
    const unsubscribe = refillService.subscribe(() => {
      loadData();
    });
    return () => unsubscribe();
  }, [selectedStoreFilter]);

  // Filtered dataset
  const filteredJobs = selectedStoreFilter === 'ALL'
    ? refillJobs
    : refillJobs.filter(j => Number(j.store_id) === Number(selectedStoreFilter));

  // Compute Metrics
  const totalRevenue = salesSummary?.sales_revenue || 0;
  const totalTransactions = salesSummary?.sales_count || 0;
  const totalUnitsSold = salesSummary?.units_sold || 0;
  const pendingJobsCount = filteredJobs.filter(j => j.status === 'pending' || j.status === 'in_progress').length;
  const successJobsCount = filteredJobs.filter(j => j.status === 'success').length;
  const failedJobsCount = filteredJobs.filter(j => j.status === 'failed').length;

  // Chart Data: Sales by Day
  const trendByDay = new Map(salesTrend.map((day) => [day.day, day]));
  const salesByDay = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const daySales = trendByDay.get(key);
    return {
      day: date.toLocaleDateString(undefined, { weekday: 'short' }),
      sales: daySales?.revenue || 0,
      orders: daySales?.orders || 0
    };
  });

  // Chart Data: Refill Status Distribution
  const refillStatusData = [
    { name: "Success", value: successJobsCount, color: "#10b981" },
    { name: "Pending", value: pendingJobsCount, color: "#f59e0b" },
    { name: "Failed", value: failedJobsCount, color: "#f43f5e" }
  ];

  // Store-wise revenue comparison
  const storeRevenueData = storeSales.slice(0, 6).map((store) => ({
    store: store.store_name || `S${store.store_id}`,
    revenue: Math.round(store.revenue)
  }));

  const handleExecuteRetry = async () => {
    if (!retryModalJob) return;
    setIsRetrying(true);
    try {
      await refillService.retryJob(retryModalJob.id);
      setRetryModalJob(null);
      await loadData();
    } catch (e) {
      alert("Retry failed: " + e.message);
    } finally {
      setIsRetrying(false);
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Page Title & Controls */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Enterprise Pharmacy Dashboard</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time multi-store monitoring & LangGraph autonomous refill operations
          </p>
        </div>

        {/* Store Filter Dropdown & Refresh */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-xs text-xs">
            <span className="text-slate-500 font-medium">Store Scope:</span>
            <select
              value={selectedStoreFilter}
              onChange={(e) => setSelectedStoreFilter(e.target.value)}
              className="bg-transparent font-bold text-slate-800 focus:outline-hidden cursor-pointer"
            >
              <option value="ALL">All Pharmacy Stores</option>
              {stores.map(s => (
                <option key={s.id} value={s.id}>
                  Store #{s.id} - {s.name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={loadData}
            className="p-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 transition shadow-xs"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-teal-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* KPI Statistic Cards (8 Key Metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Total Medicines"
          value={medicines.length}
          subtitle="Active formulary catalog"
          icon={Pill}
          color="teal"
        />
        <StatCard
          title="Managed Stores"
          value={stores.length}
          subtitle="Operating retail branches"
          icon={Store}
          color="navy"
        />
        <StatCard
          title="Total Sales Revenue"
          value={`Rs ${totalRevenue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          subtitle={`${totalTransactions} total transactions`}
          icon={IndianRupee}
          color="green"
        />
        <StatCard
          title="Warehouse Stock"
          value={warehouseInventory.reduce((sum, item) => sum + item.quantity, 0).toLocaleString()}
          subtitle="Warehouse inventory location 0"
          icon={Warehouse}
          color="indigo"
        />

        <StatCard
          title="Units Sold"
          value={totalUnitsSold.toLocaleString()}
          subtitle="In recorded sales"
          icon={AlertTriangle}
          color="amber"
        />
        <StatCard
          title="Pending Refills"
          value={pendingJobsCount}
          subtitle="In LangGraph agent queue"
          icon={Clock}
          color="blue"
        />
        <StatCard
          title="Successful Refills"
          value={successJobsCount}
          subtitle="Jobs marked complete"
          icon={CheckCircle2}
          color="green"
        />
        <StatCard
          title="Failed Refills"
          value={failedJobsCount}
          subtitle="Awaiting user retry"
          icon={XCircle}
          color="rose"
        />
      </div>

      {/* Interactive Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Sales Performance Trend */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Sales & Order Velocity</h3>
              <p className="text-xs text-slate-500">Weekly revenue trends across stores</p>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 bg-slate-50 text-slate-600 rounded-full border border-slate-200">
              Last 7 days
            </span>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={salesByDay}>
                <XAxis dataKey="day" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(val) => `Rs ${val}`} />
                <Tooltip 
                  formatter={(value) => [`Rs ${value}`, 'Sales']}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Line type="monotone" dataKey="sales" stroke="#0d9488" strokeWidth={3} dot={{ r: 4, fill: "#0d9488" }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Refill Job Status Distribution */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900">AI Agent Refill Status</h3>
              <Sparkles className="w-4 h-4 text-teal-600" />
            </div>
            <p className="text-xs text-slate-500">Autonomous replenishment job distribution</p>
          </div>

          <div className="h-52 my-auto">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={refillStatusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={75}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {refillStatusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend iconType="circle" wrapperStyle={{ fontSize: '11px' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Background workflow runs after sales and retries</span>
            <Link to="/refills" className="text-teal-600 font-semibold hover:underline flex items-center gap-1">
              View All <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </div>

      </div>

      {/* Store-Wise Comparison & Recent Agent Decisions */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Store Comparison Bar Chart */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Store-Wise Sales Performance</h3>
              <p className="text-xs text-slate-500">Revenue comparison across leading stores</p>
            </div>
            <Link to="/stores" className="text-xs text-teal-600 font-semibold hover:underline">
              Manage Stores
            </Link>
          </div>

          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={storeRevenueData}>
                <XAxis dataKey="store" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `Rs ${v}`} />
                <Tooltip 
                  formatter={(v) => [`Rs ${v}`, 'Revenue']}
                  contentStyle={{ backgroundColor: '#0f172a', borderRadius: '8px', color: '#fff', fontSize: '12px' }}
                />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Latest Autonomous AI Decisions */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recent AI Agent Refill Decisions</h3>
              <p className="text-xs text-slate-500">Real-time evaluations by Store & Warehouse Agents</p>
            </div>
            <Link to="/refills" className="text-xs text-teal-600 font-semibold hover:underline flex items-center gap-1">
              Full Log <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <div className="space-y-3">
            {filteredJobs.slice(0, 4).map((job) => (
              <div 
                key={job.id}
                onClick={() => setSelectedJob(job)}
                className="p-3 rounded-xl border border-slate-100 hover:border-teal-200 bg-slate-50/60 hover:bg-white transition cursor-pointer flex items-center justify-between shadow-2xs"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-700">{job.id}</span>
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs font-semibold text-slate-800">{job.medicine_name}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {job.store_name} — Sold: <span className="font-bold text-slate-700">{job.quantity_sold} units</span>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <StatusBadge status={job.status} size="sm" />
                  {job.status === 'failed' && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setRetryModalJob(job);
                      }}
                      className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded text-[11px] font-bold transition shadow-xs"
                    >
                      Retry
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>

      {/* Refill Drawer for Inspection */}
      <RefillJobDrawer
        job={selectedJob}
        isOpen={!!selectedJob}
        onClose={() => setSelectedJob(null)}
        onRetry={(jobId) => {
          setSelectedJob(null);
          setRetryModalJob({ id: jobId });
        }}
      />

      {/* Confirmation Modal for Retrying Failed Jobs */}
      <ConfirmationModal
        isOpen={!!retryModalJob}
        title="Confirm Refill Job Retry"
        message={`Are you sure you want to retry Refill Job ${retryModalJob?.id}? This will return the existing job to pending. To run the agents, use Run AI Refill Recommendations on the recommendations page.`}
        confirmText="Confirm Retry"
        variant="warning"
        isLoading={isRetrying}
        onConfirm={handleExecuteRetry}
        onClose={() => setRetryModalJob(null)}
      />

    </div>
  );
};
