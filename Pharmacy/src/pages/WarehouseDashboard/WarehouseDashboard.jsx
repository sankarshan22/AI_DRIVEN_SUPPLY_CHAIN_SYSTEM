import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { warehouseService } from '../../services/warehouseService';
import { refillService } from '../../services/refillService';
import { 
  Warehouse, 
  Pill, 
  CheckCircle2, 
  Sparkles, 
  ArrowRight,
  Truck,
  Layers
} from 'lucide-react';
import { StatCard } from '../../components/common/StatCard';
import { StatusBadge } from '../../components/common/StatusBadge';
import { RefillJobDrawer } from '../../components/common/RefillJobDrawer';

export const WarehouseDashboard = () => {
  const { user } = useAuth();
  const warehouseId = user?.warehouse_id ?? 0;
  const warehouseName = user?.warehouse_name || `Warehouse #${warehouseId}`;

  const [loading, setLoading] = useState(true);
  const [inventory, setInventory] = useState([]);
  const [refillJobs, setRefillJobs] = useState([]);
  const [selectedJob, setSelectedJob] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [invData, jobsData] = await Promise.all([
        warehouseService.getInventory(warehouseId),
        refillService.getRefillJobs()
      ]);
      setInventory(invData);
      setRefillJobs(jobsData);
    } catch (e) {
      console.error("Warehouse dashboard error:", e);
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
  }, [warehouseId]);

  // Warehouse Metrics
  const totalStock = inventory.reduce((sum, item) => sum + item.quantity, 0);
  const incomingRequests = refillJobs.filter(j => j.status === 'pending' || j.status === 'in_progress').length;
  const completedDispatches = refillJobs.filter(j => j.status === 'success').length;

  return (
    <div className="space-y-6 animate-fade-in">
      
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-sky-900 to-slate-900 rounded-2xl p-6 text-white shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <span className="px-2.5 py-1 rounded-md bg-sky-500/20 text-sky-300 font-mono text-xs font-bold border border-sky-400/30">
              DISTRIBUTION DEPOT #{warehouseId}
            </span>
            <span className="text-xs text-slate-300 font-medium">Supervisor: <strong className="text-white font-mono">{user?.username}</strong></span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">{warehouseName}</h1>
          <p className="text-xs text-slate-300 mt-1">
            Warehouse inventory and refill-job activity for this location
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/warehouse/inventory"
            className="px-4 py-2.5 bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-xl text-xs transition shadow-lg shadow-sky-500/20 flex items-center gap-2"
          >
            <Layers className="w-4 h-4" />
            Manage Bulk Inventory
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="Available Warehouse Stock"
          value={totalStock.toLocaleString()}
          subtitle="Bulk units ready for dispatch"
          icon={Layers}
          color="indigo"
        />
        <StatCard
          title="Monitored Medicines"
          value={inventory.length}
          subtitle="Catalog stock lines"
          icon={Pill}
          color="teal"
        />
        <StatCard
          title="Incoming Refill Requests"
          value={incomingRequests}
          subtitle="Awaiting agent fulfillment"
          icon={Truck}
          color="amber"
        />
        <StatCard
          title="Completed Refill Jobs"
          value={completedDispatches}
          subtitle="Jobs marked successful"
          icon={CheckCircle2}
          color="green"
        />
      </div>

      {/* Incoming Store Refill Requests & Feasibility */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Incoming Requests Feed (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Truck className="w-5 h-5 text-sky-600" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">Incoming Pharmacy Store Refill Requests</h3>
                <p className="text-xs text-slate-500">Refill jobs and their warehouse stock availability</p>
              </div>
            </div>
            <Link to="/refills" className="text-xs text-sky-600 font-bold hover:underline">
              View All
            </Link>
          </div>

          <div className="space-y-3">
            {refillJobs.slice(0, 4).map(job => {
              const whItem = inventory.find(i => i.medicine_id === job.medicine_id);
              const availableWhQty = whItem?.quantity ?? 0;
              const decision = job.decisions?.warehouse_agent_decision;

              return (
                <div 
                  key={job.id}
                  onClick={() => setSelectedJob(job)}
                  className="p-4 rounded-xl border border-slate-100 hover:border-sky-300 bg-slate-50/50 hover:bg-white transition cursor-pointer flex flex-col justify-between shadow-2xs"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-700">{job.id}</span>
                      <span className="text-xs font-bold text-slate-900">{job.medicine_name}</span>
                    </div>
                    <StatusBadge status={job.status} size="sm" />
                  </div>

                  <div className="mt-2.5 flex items-center justify-between text-xs">
                    <span className="text-slate-500">Trigger sale quantity: <strong className="text-slate-800">{job.quantity_sold} units</strong></span>
                    <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-100 text-sky-800">
                      {decision ? (decision.refill_needed ? 'REFILL NEEDED' : 'NO REFILL NEEDED') : 'AWAITING EVALUATION'}
                    </span>
                  </div>

                  <div className="mt-2 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                    <span>Depot Stock on Hand: <strong className="text-slate-700">{availableWhQty} units</strong></span>
                    <span>Recorded replenishment: <strong className="text-slate-700">{decision?.recommended_quantity ?? 'Not recorded'}</strong></span>
                    <span>{new Date(job.created_at).toLocaleTimeString()}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Warehouse Agent Decision Log (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl p-6 border border-slate-200/80 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-900">Warehouse Agent Decision Log</h3>
              <Sparkles className="w-4 h-4 text-sky-600" />
            </div>
            <p className="text-xs text-slate-500">Decisions recorded for refill jobs</p>
          </div>

          <div className="my-4 space-y-3">
            {refillJobs.filter(j => j.decisions?.warehouse_agent_decision).slice(0, 3).map(j => {
              const d = j.decisions.warehouse_agent_decision;
              return (
                <div key={j.id} className="p-3 rounded-xl bg-sky-50/50 border border-sky-100 text-xs">
                  <div className="flex items-center justify-between font-bold text-slate-800 mb-1">
                    <span>{j.medicine_name}</span>
                    <span className={d.refill_needed ? 'text-emerald-700' : 'text-slate-600'}>
                      {d.refill_needed ? `Refill needed: ${d.recommended_quantity} units` : 'No refill needed'}
                    </span>
                  </div>
                  <p className="text-slate-500 text-[11px]">Decision recorded at {new Date(d.evaluated_at).toLocaleString()}</p>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Warehouse scope: <strong className="text-slate-700">#{warehouseId}</strong></span>
            <Link to="/warehouse/inventory" className="text-sky-600 font-bold hover:underline flex items-center gap-1">
              Bulk Stock <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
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
