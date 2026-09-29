import React from 'react';
import { AlertTriangle, CheckCircle2 } from 'lucide-react';
import type { Notification } from '../hooks/useNotification';

export const AdminNotification: React.FC<{
  notification: Notification;
  onDismiss: () => void;
}> = ({ notification, onDismiss }) => {
  const success = notification.type === 'success';

  const handleAction = () => {
    notification.action?.onClick();
    onDismiss();
  };

  return (
    <div
      role="status"
      className={`sticky top-2 z-40 mb-6 p-4 rounded-2xl border flex items-center justify-between gap-4 shadow-sm animate-fadeIn ${
        success
          ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
          : 'bg-red-50 border-red-300 text-red-900'
      }`}
    >
      <div className="flex items-center gap-2.5 text-xs font-bold min-w-0">
        {success ? (
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
        ) : (
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
        )}

        <span className="break-words">
          {notification.message}
        </span>
      </div>

      <div className="flex items-center gap-3 shrink-0">
        {notification.action && (
          <button
            type="button"
            onClick={handleAction}
            className="text-xs font-extrabold underline underline-offset-2 hover:opacity-70 transition"
          >
            {notification.action.label}
          </button>
        )}

        <button
          type="button"
          onClick={onDismiss}
          aria-label="Tutup notifikasi"
          className="text-xs opacity-60 hover:opacity-100 font-bold"
        >
          ✕
        </button>
      </div>
    </div>
  );
};