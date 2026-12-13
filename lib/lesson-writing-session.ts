export type WritingSession =
  | { phase: "read" | "write"; deadlineMs?: number }
  | { phase: "review" };

type WritingTiming = {
  source?: string;
  timeLimits?: { readingSeconds: number; writingSeconds: number };
};

export function writingLimits(task: WritingTiming) {
  return task.source ? task.timeLimits : undefined;
}

export function writingPhase(task: WritingTiming, draft: string, session: WritingSession | null) {
  return session?.phase ?? (writingLimits(task) ? "ready" : task.source && !draft ? "read" : "write");
}

export function startWritingSession(task: WritingTiming, now: number, readingEnd?: number): WritingSession {
  const limits = writingLimits(task);
  if (!limits || readingEnd === undefined) return { phase: "write" };
  const deadlineMs = readingEnd + limits.writingSeconds * 1_000;
  return deadlineMs > now ? { phase: "write", deadlineMs } : { phase: "review" };
}

export function advanceWritingClock(task: WritingTiming, session: WritingSession | null, now: number): WritingSession | null {
  if (!session || session.phase === "review" || session.deadlineMs === undefined || now < session.deadlineMs) return session;
  return session.phase === "read" ? startWritingSession(task, now, session.deadlineMs) : { phase: "review" };
}

const hanPattern = (() => {
  try { return new RegExp("\\p{Script=Han}", "gu"); } catch { return null; }
})();

export function countWrittenHanzi(draft: string): number {
  if (hanPattern) return (draft.match(hanPattern) ?? []).length;
  // Older JS engines may lack Unicode property escapes. Count the common Han
  // blocks, including supplementary-plane characters, rather than UTF-16 units.
  let count = 0;
  for (const char of draft) {
    const code = char.codePointAt(0)!;
    if (code === 0x3005 || code === 0x3007 || (code >= 0x3400 && code <= 0x4dbf) ||
      (code >= 0x4e00 && code <= 0x9fff) || (code >= 0xf900 && code <= 0xfaff) ||
      (code >= 0x20000 && code <= 0x323af)) count++;
  }
  return count;
}

export function readWritingDraft(raw: string | null): { draft: string; session: WritingSession | null } {
  if (raw) {
    try {
      const value = JSON.parse(raw) as { draft?: unknown; session?: { phase?: unknown; deadlineMs?: unknown } };
      const draft = typeof value?.draft === "string" ? value.draft.slice(0, 5_000) : "";
      const phase = value?.session?.phase;
      if (phase === "review") return { draft, session: { phase } };
      if (phase === "read" || phase === "write") {
        const deadline = value.session?.deadlineMs;
        if (deadline === undefined || (typeof deadline === "number" && Number.isFinite(deadline) && deadline > 0)) {
          return { draft, session: { phase, deadlineMs: deadline } };
        }
      }
      return { draft, session: null };
    } catch {
      // Ignore a legacy or interrupted local write.
    }
  }
  return { draft: "", session: null };
}
