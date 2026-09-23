import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { Notification } from '../hooks/useNotification';

export const AdminNotification: React.FC<{ notification: Notification; onDismiss: () => void }> = ({
  notification,
  onDismiss,
}) => {
  const success = notification.type === 'success';
  return (
    <div
      role="status"
      className={`sticky top-2 z-40 mb-6 p-4 rounded-2xl border flex items-center justify-between shadow-sm animate-fadeIn ${
        success ? 'bg-emerald-50 border-emerald-300 text-emerald-900' : 'bg-red-50 border-red-300 text-red-900'
      }`}
    >
      <div className="flex items-center gap-2.5 text-xs font-bold">
        {success ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
        )}
        <span>{notification.message}</span>
      </div>
      <button onClick={onDismiss} aria-label="Tutup notifikasi" className="text-xs opacity-60 hover:opacity-100 font-bold">
        ✕
      </button>
    </div>
  );
};
