import React from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';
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
      role={success ? 'status' : 'alert'}
      aria-live={success ? 'polite' : 'assertive'}
      className={`fixed left-4 right-4 top-4 z-[70] mx-auto flex w-auto max-w-xl items-center justify-between gap-4 rounded-2xl border p-4 shadow-lg animate-fadeIn sm:left-auto sm:right-4 sm:w-[min(32rem,calc(100vw-2rem))] ${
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
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full opacity-60 transition hover:bg-black/5 hover:opacity-100"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
};