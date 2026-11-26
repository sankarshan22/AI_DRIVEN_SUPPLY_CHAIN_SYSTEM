import React from 'react';
import { AlertTriangle, X } from 'lucide-react';

export const ConfirmationModal = ({ 
  isOpen, 
  title = "Confirm Action", 
  message, 
  confirmText = "Confirm", 
  cancelText = "Cancel", 
  variant = "primary", // primary, danger, warning
  onConfirm, 
  onClose,
  isLoading = false
}) => {
  if (!isOpen) return null;

  const btnColors = {
    primary: "bg-teal-600 hover:bg-teal-700 text-white",
    danger: "bg-rose-600 hover:bg-rose-700 text-white",
    warning: "bg-amber-600 hover:bg-amber-700 text-white"
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden transform transition-all">
        <div className="p-6">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2 text-slate-800">
              {variant === 'danger' && <AlertTriangle className="w-5 h-5 text-rose-500" />}
              {variant === 'warning' && <AlertTriangle className="w-5 h-5 text-amber-500" />}
              <h3 className="font-bold text-lg">{title}</h3>
            </div>
            <button 
              onClick={onClose}
              disabled={isLoading}
              className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <p className="text-slate-600 text-sm mt-4 leading-relaxed">
            {message}
          </p>

          <div className="mt-6 flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition"
            >
              {cancelText}
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className={`px-5 py-2 text-sm font-medium rounded-lg shadow-sm transition flex items-center gap-2 ${btnColors[variant] || btnColors.primary}`}
            >
              {isLoading && <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>}
              {confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
