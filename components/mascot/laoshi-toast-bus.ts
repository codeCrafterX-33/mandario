import type { LaoshiMascotMood } from './LaoshiMascot';

export const LAOSHI_TOAST_EVENT = 'mandario-laoshi-toast';

export type LaoshiToastPayload = {
  message: string;
  title?: string;
  mood?: LaoshiMascotMood;
  durationMs?: number;
  dedupeKey?: string;
};

export function showLaoshiToast(payload: LaoshiToastPayload) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<LaoshiToastPayload>(LAOSHI_TOAST_EVENT, { detail: payload }));
}
