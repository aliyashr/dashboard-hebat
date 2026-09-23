import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { getErrorMessage } from '../../lib/api';

export const LoadingState: React.FC<{ label?: string; className?: string }> = ({
  label = 'Memuat data...',
  className = '',
}) => (
  <div className={`flex items-center justify-center gap-3 py-10 text-sm text-slate-500 ${className}`}>
    <span className="w-5 h-5 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
    {label}
  </div>
);

export const ErrorState: React.FC<{ error: unknown; onRetry?: () => void; className?: string }> = ({
  error,
  onRetry,
  className = '',
}) => (
  <div
    role="alert"
    className={`flex flex-col items-center justify-center gap-3 py-10 text-center text-sm text-red-700 ${className}`}
  >
    <AlertCircle className="w-6 h-6" />
    <span>Gagal memuat data: {getErrorMessage(error)}</span>
    {onRetry && (
      <button
        onClick={onRetry}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-red-200 text-red-700 text-xs font-bold hover:bg-red-50"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Coba lagi
      </button>
    )}
  </div>
);

export const EmptyState: React.FC<{ label: string; className?: string }> = ({ label, className = '' }) => (
  <div className={`flex flex-col items-center justify-center gap-2 py-10 text-sm text-slate-400 ${className}`}>
    <Inbox className="w-6 h-6" />
    {label}
  </div>
);
