import type { AttemptStatus } from "./exam-attempt";

export const NORMAL_AUTOSAVE_DEBOUNCE_MS = 650;
export const URGENT_AUTOSAVE_WINDOW_MS = 10_000;

export function isTerminalAttemptStatus(status: AttemptStatus): boolean {
  return status !== "IN_PROGRESS";
}

export function isAttemptEditingLocked(params: {
  remainingSeconds: number;
  isSubmitting: boolean;
  isFinalized: boolean;
  expiresAtMs?: number;
  nowMs?: number;
}): boolean {
  if (params.isFinalized || params.isSubmitting || params.remainingSeconds <= 0) {
    return true;
  }
  if (
    typeof params.expiresAtMs === "number" &&
    Number.isFinite(params.expiresAtMs) &&
    typeof params.nowMs === "number" &&
    params.nowMs >= params.expiresAtMs
  ) {
    return true;
  }
  return false;
}

export function getAutosaveDebounceMs(remainingMs: number): number {
  if (remainingMs <= URGENT_AUTOSAVE_WINDOW_MS) {
    return 0;
  }
  return NORMAL_AUTOSAVE_DEBOUNCE_MS;
}

/**
 * Only clear the local recovery backup when the server confirms a terminal status
 * AND either accepted the submitted answers or there were no unsaved local changes.
 * If expiry finalized older stored answers while newer local edits were unsaved,
 * preserve the backup rather than silently deleting it.
 */
export function shouldClearLocalAttemptBackup(
  result: { status: AttemptStatus; accepted: boolean } | null,
  hasUnsavedLocalChanges = false,
): boolean {
  if (!result || !isTerminalAttemptStatus(result.status)) {
    return false;
  }
  return result.accepted || !hasUnsavedLocalChanges;
}

export type SubmissionFailureAction = "retry_expired" | "wait_for_user";

export function getSubmissionFailureAction(params: {
  hasExpired: boolean;
  hasPendingAutoSubmit: boolean;
}): SubmissionFailureAction {
  return params.hasExpired || params.hasPendingAutoSubmit
    ? "retry_expired"
    : "wait_for_user";
}
