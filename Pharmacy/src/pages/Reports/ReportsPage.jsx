import React, { useState, useEffect } from 'react';
import { dashboardService } from '../../services/dashboardService';
import { storeService } from '../../services/storeService';
import { medicineService } from '../../services/medicineService';
import { 
  BarChart3, 
  Download, 
  Calendar, 
  TrendingUp, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle,
  FileText
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend
} from 'recharts';

export const ReportsPage = () => {
  const [report, setReport] = useState(null);
  const [stores, setStores] = useState([]);
  const [medicines, setMedicines] = useState([]);

  // Time Range Filter
  const [timeRange, setTimeRange] = useState('30D');
  const rangeDays = { '7D': 7, '30D': 30, '90D': 90, '1Y': 365 }[timeRange];

  useEffect(() => {
    Promise.all([storeService.getStores(), medicineService.getMedicines()])
      .then(([storeData, medData]) => {
        setStores(storeData);
        setMedicines(medData);
      })
      .catch((error) => console.error("Reports reference data error:", error));
  }, []);

  useEffect(() => {
    const fetchReport = async () => {
      try {
        setReport(await dashboardService.getReports({ days: rangeDays }));
      } catch (e) {
        console.error("Reports aggregate error:", e);
      }
    };
    fetchReport();
  }, [rangeDays]);

  const totalSalesRevenue = report?.sales.revenue || 0;
  const successRefills = report?.refills.success || 0;
  const failedRefills = report?.refills.failed || 0;
  const totalRefills = report?.refills.count || 0;
  const successRate = totalRefills > 0
    ? ((successRefills / totalRefills) * 100).toFixed(1)
    : '0.0';
  const monthlySalesData = (report?.monthly_sales || []).map((month) => ({
    month: new Date(`${month.month}-01T00:00:00`).toLocaleDateString(undefined, { month: 'short', year: '2-digit' }),
    revenue: month.revenue
  }));
  const storePerformance = (report?.store_sales || []).map((store) => ({
    store: store.store_name || `S${store.store_id}`,
    name: store.store_name,
    revenue: Math.round(store.revenue)
  }));

  const exportReportCSV = () => {
    const headers = ["Metric", "Value"];
    const rows = [
      ["Report Generation Date", new Date().toISOString()],
      [`Sales Revenue (${timeRange})`, `Rs ${totalSalesRevenue.toFixed(2)}`],
      [`Dispensing Transactions (${timeRange})`, report?.sales.count || 0],
      [`Refill Jobs Created (${timeRange})`, totalRefills],
      ["AI Replenishment Success Rate", `${successRate}%`],
      [`Failed Jobs (${timeRange})`, failedRefills],
      ["Total Active Formulary Lines", medicines.length],
      ["Total Retail Outlets", stores.length]
    ];

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(e => e.join(","))].join("\n");
    const encoded = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encoded);
    link.setAttribute("download", `enterprise_pharmacy_analytics_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">Executive Reports & Analytics</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Operational replenishment metrics, financial telemetry, and LangGraph autonomous throughput
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center bg-white border border-slate-200 rounded-xl p-1 text-xs shadow-xs">
            {['7D', '30D', '90D', '1Y'].map(t => (
              <button
                key={t}
                onClick={() => setTimeRange(t)}
                className={`px-3 py-1 rounded-lg font-bold transition ${
                  timeRange === t ? 'bg-slate-900 text-white' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <button
            onClick={exportReportCSV}
            className="px-3.5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-xs"
          >
            <Download className="w-3.5 h-3.5" />
            Export Executive Report
          </button>
        </div>
      </div>

      {/* Metric Highlights */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-bold text-slate-400 uppercase">Total Sales Revenue</p>
          <h3 className="text-2xl font-extrabold text-slate-900 mt-1">Rs {totalSalesRevenue.toFixed(2)}</h3>
          <span className="text-[11px] font-medium text-slate-500 mt-2 block">Selected period: {timeRange}</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-bold text-slate-400 uppercase">AI Refill Success Rate</p>
          <h3 className="text-2xl font-extrabold text-teal-700 mt-1">{successRate}%</h3>
          <span className="text-[11px] font-medium text-slate-500 mt-2 block">Store & Warehouse Agent alignment</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-bold text-slate-400 uppercase">Total Dispensed Units</p>
          <h3 className="text-2xl font-extrabold text-slate-900 mt-1">
            {report?.sales.units || 0} units
          </h3>
          <span className="text-[11px] font-medium text-slate-500 mt-2 block">Across {report?.sales.count || 0} transactions</span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-xs">
          <p className="text-xs font-bold text-slate-400 uppercase">Exceptions / Failed Jobs</p>
          <h3 className="text-2xl font-extrabold text-rose-600 mt-1">{failedRefills}</h3>
          <span className="text-[11px] font-medium text-slate-500 mt-2 block">Awaiting explicit manual retry</span>
        </div>
      </div>

      {/* Multi-Chart Analytics */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Monthly Revenue Chart */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Monthly Revenue Trajectory</h3>
          <p className="text-xs text-slate-500 mb-4">Recorded revenue for the selected period ({timeRange})</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlySalesData}>
                <XAxis dataKey="month" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `Rs ${v / 1000}k`} />
                <Tooltip formatter={(v) => [`Rs ${v}`, 'Revenue']} />
                <Bar dataKey="revenue" fill="#0f766e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Store Comparison Chart */}
        <div className="bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-1">Store Revenue Benchmarking</h3>
          <p className="text-xs text-slate-500 mb-4">Comparative turnover across retail stores</p>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={storePerformance.slice(0, 8)}>
                <XAxis dataKey="store" stroke="#94a3b8" fontSize={11} />
                <YAxis stroke="#94a3b8" fontSize={11} tickFormatter={(v) => `Rs ${v}`} />
                <Tooltip formatter={(v) => [`Rs ${v}`, 'Revenue']} />
                <Bar dataKey="revenue" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

    </div>
  );
};
