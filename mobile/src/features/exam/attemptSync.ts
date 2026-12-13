import type { MobileAttemptResponse } from "@/api/types";

export type AttemptSheet = Pick<MobileAttemptResponse, "currentQuestionIndex" | "reviewQuestionIds" | "selectedAnswers">;
type AttemptIdentity = Pick<MobileAttemptResponse, "attemptId" | "expiresAt">;
type ConfirmedAttempt = AttemptSheet & AttemptIdentity & { progressRevision: number };
export type AttemptDraft = AttemptSheet & AttemptIdentity & { baseRevision: number; baseSheet?: AttemptSheet };
export type LocalAttemptBackup = AttemptDraft | ConfirmedAttempt; // Pre-upgrade backups have only a local edit counter.
export type WriteKind = "save" | "reading" | "submit";
export type WriteResult = Pick<MobileAttemptResponse, "attemptId" | "status" | "progressRevision"> & { accepted: boolean; savedState?: AttemptSheet; rejectedQuestionIds?: number[] };
type Outcome = "saved" | "reading" | "complete" | "endedWithDraft" | "sectionClosed" | "conflict" | "ignored";
export type AttemptDifference = {
  key: string; id: number; flag: boolean; device: string; saved: string;
  base?: string; localOnly: boolean; section: string;
};

function sheetOf({ selectedAnswers, reviewQuestionIds, currentQuestionIndex }: AttemptSheet): AttemptSheet {
  return { selectedAnswers, reviewQuestionIds, currentQuestionIndex };
}

function differences(base: AttemptSheet | undefined, local: AttemptSheet, latest: MobileAttemptResponse) {
  const rows: AttemptDifference[] = [];
  for (const q of latest.questions) {
    for (const flag of [false, true]) {
      const read = (s: AttemptSheet) => flag ? s.reviewQuestionIds.includes(q.id) : s.selectedAnswers[q.id];
      const before = base && read(base);
      const device = read(local), saved = read(latest);
      // Answers changed on the other device only are never offered for replacement.
      if (device === saved || (base && device === before)) continue;
      const format = (v: ReturnType<typeof read> | undefined) => {
        if (typeof v === "boolean") return v ? "Flagged" : "Not flagged";
        if (typeof v === "number") return `${String.fromCharCode(65 + v)}. ${q.options[v] ?? ""}`;
        return v || "Unanswered";
      };
      rows.push({
        key: `${flag ? "flag" : "answer"}:${q.id}`, id: q.id, flag, section: q.section,
        device: format(device), saved: format(saved), base: base ? format(before) : undefined,
        localOnly: Boolean(base && before === saved),
      });
    }
  }
  return rows;
}

// A local edit count isn't a version. Keep divergent, unbased drafts visible
// for review, but never send them over an unrelated server revision.
export function createAttemptSync(
  server: ConfirmedAttempt,
  local: LocalAttemptBackup | null,
  send: (kind: WriteKind, payload: AttemptDraft & { startReading?: boolean }) => Promise<WriteResult>,
  persist: (draft: AttemptDraft | null) => void,
) {
  let baseRevision = server.progressRevision;
  const backup = local?.attemptId === server.attemptId ? local : null;
  let dirty = Boolean(backup && JSON.stringify(sheetOf(backup)) !== JSON.stringify(sheetOf(server)));
  let blocked = Boolean(dirty && backup && (
    !("baseRevision" in backup) || backup.baseRevision !== baseRevision || backup.expiresAt !== server.expiresAt
  ));
  let sheet = sheetOf(dirty && backup ? backup : server);
  let baseSheet = blocked ? (backup && "baseSheet" in backup ? backup.baseSheet : undefined) : sheetOf(server);
  let comparison: { latest: MobileAttemptResponse; rows: AttemptDifference[] } | undefined;
  let tail = Promise.resolve();
  let finishing = false;
  let closed = false;
  let sectionVersion = 0;

  const draft = (): AttemptDraft => ({
    ...sheet, attemptId: server.attemptId, expiresAt: server.expiresAt, baseRevision,
  });
  // The three-way baseline belongs only in device storage, never in API requests.
  const backupDraft = () => persist({ ...draft(), baseSheet });

  async function write(kind: WriteKind): Promise<Outcome> {
    if (closed || blocked || (kind === "save" && !dirty)) return "ignored";
    const sent = sheet;
    const result = await send(kind, { ...draft(), ...(kind === "reading" ? { startReading: true } : {}) });
    if (closed) return "ignored";
    const complete = result?.status === "SUBMITTED" || result?.status === "AUTO_SUBMITTED";
    if (result?.attemptId !== server.attemptId || typeof result.accepted !== "boolean") {
      blocked = true;
      return "conflict";
    }
    if (complete && !result.accepted) {
      closed = true;
      const unconfirmed = result.savedState
        ? JSON.stringify(sheet.selectedAnswers) !== JSON.stringify(result.savedState.selectedAnswers)
        : dirty;
      if (unconfirmed) return "endedWithDraft";
      persist(null);
      return "complete";
    }
    const rejected = result.rejectedQuestionIds ?? [];
    const partial = rejected.length > 0 && result.status === "IN_PROGRESS";
    if (!result.accepted || result.progressRevision !== baseRevision + 1 ||
        result.status !== (kind === "submit" && !partial ? "SUBMITTED" : "IN_PROGRESS") || (partial && !result.savedState)) {
      blocked = true;
      return "conflict";
    }

    // Rebase only edits made while *this* save was acknowledged. Never borrow
    // the returned revision from a rejected or interrupted request.
    baseRevision = result.progressRevision;
    baseSheet = sheetOf(result.savedState ?? sent);
    dirty = sent !== sheet;
    if (partial && result.savedState) {
      const selectedAnswers = { ...sheet.selectedAnswers };
      for (const id of rejected) {
        const value = result.savedState.selectedAnswers[id];
        if (value === undefined) delete selectedAnswers[id];
        else selectedAnswers[id] = value;
      }
      sheet = { ...sheet, selectedAnswers };
      sectionVersion++;
      if (dirty) backupDraft(); else persist(null);
      return "sectionClosed";
    }
    if (dirty) backupDraft(); else persist(null);
    if (kind !== "save") closed = true;
    return kind === "submit" ? "complete" : kind === "reading" ? "reading" : "saved";
  }

  return {
    get sheet() { return sheet; },
    get blocked() { return blocked; },
    get dirty() { return dirty; },
    compare(latest: MobileAttemptResponse) {
      comparison = undefined;
      if (closed || !blocked || latest.attemptId !== server.attemptId ||
          latest.status !== "IN_PROGRESS" || latest.expiresAt !== server.expiresAt ||
          !Number.isInteger(latest.progressRevision) || latest.progressRevision < baseRevision) return null;
      const rows = differences(baseSheet, sheet, latest);
      comparison = { latest, rows };
      return rows;
    },
    async reconcile(selected: string[], now: number): Promise<Outcome> {
      if (!blocked || closed || !comparison) return "ignored";
      const { latest, rows } = comparison;
      comparison = undefined; // Each fresh comparison authorizes at most one PATCH.
      if (now >= Date.parse(latest.expiresAt)) return "conflict";
      const chosen = rows.filter(row => selected.includes(row.key));
      const phase = latest.paperPhases?.find(p => p.endsAt > now);
      if (!chosen.length || chosen.some(row => !row.flag && latest.paperPhases && !phase?.editable.includes(row.section))) {
        return "conflict";
      }
      const selectedAnswers = { ...latest.selectedAnswers };
      const flags = new Set(latest.reviewQuestionIds);
      for (const { flag, id } of chosen) {
        if (flag) {
          if (sheet.reviewQuestionIds.includes(id)) flags.add(id); else flags.delete(id);
        } else if (sheet.selectedAnswers[id] === undefined) delete selectedAnswers[id];
        else selectedAnswers[id] = sheet.selectedAnswers[id];
      }
      const merged = { ...sheetOf(latest), selectedAnswers, reviewQuestionIds: [...flags] };
      const result = await send("save", {
        ...merged, attemptId: latest.attemptId, expiresAt: latest.expiresAt, baseRevision: latest.progressRevision,
      });
      if (closed) return "ignored";
      if (result?.attemptId !== latest.attemptId || result.accepted !== true || result.status !== "IN_PROGRESS" ||
          result.progressRevision !== latest.progressRevision + 1 || result.rejectedQuestionIds?.length ||
          !result.savedState || JSON.stringify(sheetOf(result.savedState)) !== JSON.stringify(merged)) {
        return "conflict";
      }
      closed = true;
      persist(null);
      return "saved";
    },
    edit(changes: Partial<AttemptSheet>) {
      if (closed || blocked || finishing) return;
      sheet = { ...sheet, ...changes };
      dirty = true;
      backupDraft();
    },
    flush(kind: WriteKind): Promise<Outcome> {
      if (closed || blocked || finishing) return Promise.resolve("ignored");
      if (kind !== "save") finishing = true;
      const version = sectionVersion;
      const result = tail.then((): Outcome | Promise<Outcome> =>
        kind !== "save" && version !== sectionVersion ? "ignored" : write(kind));
      tail = result.then(() => {}, () => {});
      return result.finally(() => { if (kind !== "save") finishing = false; });
    },
    dispose() { closed = true; },
  };
}
