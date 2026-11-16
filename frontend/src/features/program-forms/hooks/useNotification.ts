import { useEffect, useRef, useState } from 'react';
import type { Notify, NotifyAction } from '../shared';

export interface Notification {
  type: 'success' | 'error';
  message: string;
  action?: NotifyAction;
}

/** Notifikasi sementara yang hilang sendiri setelah `durationMs`. */
export function useNotification(durationMs = 6000) {
  const [notification, setNotification] = useState<Notification | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const notify: Notify = (type, message, action?) => {
    setNotification({ type, message, action });
    window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setNotification(null), durationMs);
  };

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  return { notification, notify, dismiss: () => setNotification(null) };
}
