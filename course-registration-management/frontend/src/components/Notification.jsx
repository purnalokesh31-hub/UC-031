import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

export default function Notification({ type = 'info', message, onClose, duration = 5000 }) {
  useEffect(() => {
    if (duration && onClose) {
      const timer = setTimeout(() => {
        onClose();
      }, duration);
      return () => clearTimeout(timer);
    }
  }, [duration, onClose]);

  if (!message) return null;

  const isSuccess = type === 'success';
  const isError = type === 'error';

  return (
    <div
      className={`flex items-start justify-between p-4 mb-5 rounded-xl border shadow-sm transition-all animate-fadeIn ${
        isSuccess
          ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
          : isError
          ? 'bg-rose-50 border-rose-200 text-rose-900'
          : 'bg-indigo-50 border-indigo-200 text-indigo-900'
      }`}
    >
      <div className="flex items-start space-x-3">
        {isSuccess ? (
          <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 flex-shrink-0" />
        ) : isError ? (
          <AlertCircle className="w-5 h-5 text-rose-600 mt-0.5 flex-shrink-0" />
        ) : (
          <Info className="w-5 h-5 text-indigo-600 mt-0.5 flex-shrink-0" />
        )}
        <div>
          <p className="text-sm font-semibold">{isSuccess ? 'Success' : isError ? 'Error' : 'Notice'}</p>
          <p className="text-sm mt-0.5 whitespace-pre-line">{message}</p>
        </div>
      </div>
      {onClose && (
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-slate-600 ml-3 p-1 rounded-lg hover:bg-black/5 transition"
          aria-label="Close notification"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}
