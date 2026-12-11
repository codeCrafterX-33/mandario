"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { CharacterWritingSync } from "@/lib/character-writing-sync";

export type { CharacterWritingSyncStatus } from "@/lib/character-writing-sync";

export function useCharacterWritingSync(userId: string | null, enabled: boolean) {
  // The keys, snapshot, ref, in-flight lifecycle, and callbacks all belong to one account.
  const controller = useMemo(() => new CharacterWritingSync(enabled ? userId : null), [userId, enabled]);
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot);
  useEffect(() => {
    void controller.start();
    if (!enabled || !userId) return () => controller.stop();
    const refresh = () => { void controller.sync(); };
    const storage = (event: StorageEvent) => { if (controller.ownsStorageKey(event.key)) refresh(); };
    window.addEventListener("online", refresh);
    window.addEventListener("focus", refresh);
    window.addEventListener("storage", storage);
    // Also retry transient server failures when the network never emits an online event.
    const retry = window.setInterval(() => {
      if (controller.getSnapshot().shouldRetry) refresh();
    }, 30_000);
    return () => {
      controller.stop();
      window.removeEventListener("online", refresh);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("storage", storage);
      window.clearInterval(retry);
    };
  }, [controller, enabled, userId]);
  return { ...snapshot, progressRef: controller.progressRef, recordOutcome: controller.recordOutcome };
}
