'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { LaoshiMascot, type LaoshiMascotMood } from './LaoshiMascot';
import { LAOSHI_TOAST_EVENT, showLaoshiToast, type LaoshiToastPayload } from './laoshi-toast-bus';
import './laoshi-toast.css';

export { showLaoshiToast, type LaoshiToastPayload };

type ToastItem = {
  id: string;
  message: string;
  title?: string;
  mood: LaoshiMascotMood;
  dedupeKey?: string;
};

const MAX_VISIBLE = 3;

export function LaoshiToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const timers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const dismiss = useCallback((id: string) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts(prev => prev.filter(item => item.id !== id));
  }, []);

  useEffect(() => {
    const activeTimers = timers.current;
    const handleToast = (event: Event) => {
      const detail = (event as CustomEvent<LaoshiToastPayload>).detail;
      if (!detail || typeof detail.message !== 'string' || !detail.message.trim()) return;
      const mood: LaoshiMascotMood = detail.mood ?? 'tip';
      const durationMs = detail.durationMs ?? (mood === 'strict' ? 5000 : 3500);
      const id = detail.dedupeKey ? `key:${detail.dedupeKey}` : `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;

      const existingTimer = activeTimers.get(id);
      if (existingTimer) clearTimeout(existingTimer);

      setToasts(prev => {
        const filtered = prev.filter(item => item.id !== id);
        const next = [...filtered, { id, message: detail.message, title: detail.title, mood, dedupeKey: detail.dedupeKey }];
        if (next.length > MAX_VISIBLE) {
          const dropped = next.slice(0, next.length - MAX_VISIBLE);
          for (const item of dropped) {
            const t = activeTimers.get(item.id);
            if (t) {
              clearTimeout(t);
              activeTimers.delete(item.id);
            }
          }
          return next.slice(-MAX_VISIBLE);
        }
        return next;
      });

      const timer = setTimeout(() => {
        activeTimers.delete(id);
        setToasts(prev => prev.filter(item => item.id !== id));
      }, durationMs);
      activeTimers.set(id, timer);
    };

    window.addEventListener(LAOSHI_TOAST_EVENT, handleToast);
    return () => {
      window.removeEventListener(LAOSHI_TOAST_EVENT, handleToast);
      for (const timer of activeTimers.values()) clearTimeout(timer);
      activeTimers.clear();
    };
  }, []);

  if (!toasts.length) return null;

  return (
    <div className="laoshi-toast-viewport" aria-live="polite" aria-relevant="additions text">
      {toasts.map(toast => (
        <div
          key={toast.id}
          className={`laoshi-toast laoshi-toast--${toast.mood}`}
          role={toast.mood === 'strict' ? 'alert' : 'status'}
        >
          <LaoshiMascot mood={toast.mood} size="xs" />
          <div className="laoshi-toast-body">
            <strong className="laoshi-toast-title">{toast.title ?? 'Logan Laoshi'}</strong>
            <p className="laoshi-toast-message">{toast.message}</p>
          </div>
          <button
            type="button"
            className="laoshi-toast-dismiss"
            aria-label="Dismiss notification"
            onClick={() => dismiss(toast.id)}
          >
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
