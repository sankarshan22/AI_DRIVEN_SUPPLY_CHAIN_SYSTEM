import React from 'react';
import { Clock, PlayCircle, CheckCircle2, AlertCircle } from 'lucide-react';

export const StatusBadge = ({ status, size = "md" }) => {
  const norm = (status || "").toLowerCase().trim();

  let label = "Pending";
  let colorClasses = "bg-amber-50 text-amber-700 border-amber-200";
  let Icon = Clock;

  if (norm === "in_progress" || norm === "in progress" || norm === "evaluating") {
    label = "In Progress";
    colorClasses = "bg-blue-50 text-blue-700 border-blue-200 animate-pulse";
    Icon = PlayCircle;
  } else if (norm === "success" || norm === "approved" || norm === "completed" || norm === "completed_no_refill_needed") {
    label = norm === "completed_no_refill_needed" ? "No Refill Needed" : "Success";
    colorClasses = "bg-emerald-50 text-emerald-700 border-emerald-200";
    Icon = CheckCircle2;
  } else if (norm === "failed" || norm === "rejected" || norm === "error") {
    label = "Failed";
    colorClasses = "bg-rose-50 text-rose-700 border-rose-200";
    Icon = AlertCircle;
  } else if (norm === "in_stock" || norm === "adequate") {
    label = "In Stock";
    colorClasses = "bg-emerald-50 text-emerald-700 border-emerald-200";
    Icon = CheckCircle2;
  } else if (norm === "low_stock") {
    label = "Low Stock";
    colorClasses = "bg-amber-50 text-amber-700 border-amber-200";
    Icon = AlertCircle;
  } else if (norm === "out_of_stock") {
    label = "Out of Stock";
    colorClasses = "bg-rose-50 text-rose-700 border-rose-200";
    Icon = AlertCircle;
  }

  const sizeClasses = size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs font-semibold";

  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border ${colorClasses} ${sizeClasses}`}>
      <Icon className={size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5"} />
      {label}
    </span>
  );
};
