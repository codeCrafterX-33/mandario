// Server-side persistence. The catalogue and stroke files remain bundled, not per-learner database data.
import type { Prisma, PrismaClient } from '../generated/prisma/client';
import { characterLabCatalogue } from './character-lab-corpus';
import {
  recordCharacterWritingOutcome, type CharacterWritingEntry, type CharacterWritingProgress,
} from './character-lab-progress';
import { RequestValidationError } from './request-safety';

type Grade = CharacterWritingEntry['outcome'];
type Attempt = { operationId: string; characterId: string; outcome: Grade; practisedAt: number };
type Submission = { accountId: string; attempts: Attempt[]; legacy?: CharacterWritingProgress };
type Snapshot = { progress: CharacterWritingProgress; revision: number };
type State = Snapshot & { baseline: CharacterWritingProgress };

const catalogue = new Set(characterLabCatalogue.map(c => c.id));
const MAX_BATCH = 64;
const CLOCK_SKEW_MS = 5 * 60_000;
const MAX_REVIEW_INTERVAL = 30 * 86_400_000;
const EMPTY: State = { progress: {}, baseline: {}, revision: 0 };
const invalid = (): never => { throw new RequestValidationError('Invalid writing progress.', 400); };
const conflict = (): never => { throw new RequestValidationError('A writing attempt ID was reused for a different result.', 409); };
const forbidden = (): never => { throw new RequestValidationError('Learning access is required.', 403); };

function record(x: unknown): x is Record<string, unknown> {
  return x !== null && typeof x === 'object' && !Array.isArray(x);
}
function onlyKeys(x: Record<string, unknown>, allowed: readonly string[]) {
  return Object.keys(x).every(k => allowed.includes(k));
}
function natural(x: unknown): x is number { return typeof x === 'number' && Number.isSafeInteger(x) && x >= 0; }
function grade(x: unknown): x is Grade { return x === 'assisted' || x === 'unaided' || x === 'missed'; }
function knownGlyph(x: unknown): x is string { return typeof x === 'string' && catalogue.has(x); }
function sameAttempt(a: Attempt, b: Attempt) {
  return a.characterId === b.characterId && a.outcome === b.outcome && a.practisedAt === b.practisedAt;
}

/** Fail an entire malformed request before creating any durable receipt or changing a counter. */
export function parseWritingProgressRequest(value: unknown, now = Date.now()): Submission {
  if (!record(value) || !onlyKeys(value, ['accountId', 'attempts', 'legacy'])) return invalid();
  const { accountId, attempts } = value;
  if (typeof accountId !== 'string' || !accountId || accountId.length > 256 || accountId.trim() !== accountId ||
      !Array.isArray(attempts) || attempts.length > MAX_BATCH) return invalid();
  const seen = new Map<string, Attempt>();
  const checked: Attempt[] = [];
  for (const a of attempts) {
    if (!record(a) || !onlyKeys(a, ['operationId', 'characterId', 'outcome', 'practisedAt'])) return invalid();
    const { operationId, characterId, outcome, practisedAt } = a;
    if (typeof operationId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(operationId) ||
      !knownGlyph(characterId) || !grade(outcome) || !natural(practisedAt) || practisedAt > now + CLOCK_SKEW_MS) return invalid();
    const attempt = { operationId, characterId, outcome, practisedAt };
    const previous = seen.get(operationId);
    if (previous && !sameAttempt(previous, attempt)) return conflict();
    if (!previous) { seen.set(operationId, attempt); checked.push(attempt); }
  }
  if (!Object.hasOwn(value, 'legacy')) return { accountId, attempts: checked };
  if (!record(value.legacy)) return invalid();
  const legacy: CharacterWritingProgress = {};
  for (const [id, e] of Object.entries(value.legacy)) {
    if (!knownGlyph(id) || !record(e) || !onlyKeys(e, ['outcome', 'attempts', 'unaidedStreak', 'lastPractisedAt', 'nextReviewAt'])) return invalid();
    const { outcome, attempts: count, unaidedStreak, lastPractisedAt, nextReviewAt } = e;
    if (!grade(outcome) || !natural(count) || !count || !natural(unaidedStreak) || unaidedStreak > count ||
      (outcome === 'unaided') !== (unaidedStreak > 0) || !natural(lastPractisedAt) || lastPractisedAt > now + CLOCK_SKEW_MS ||
      !natural(nextReviewAt) || nextReviewAt < lastPractisedAt || nextReviewAt - lastPractisedAt > MAX_REVIEW_INTERVAL) return invalid();
    legacy[id] = { outcome, attempts: count, unaidedStreak, lastPractisedAt, nextReviewAt };
  }
  return { accountId, attempts: checked, legacy };
}

function sameWritingEntry(a: CharacterWritingEntry, b: CharacterWritingEntry) {
  return a.outcome === b.outcome && a.attempts === b.attempts && a.unaidedStreak === b.unaidedStreak &&
    a.lastPractisedAt === b.lastPractisedAt && a.nextReviewAt === b.nextReviewAt;
}

const compareAttempts = (a: Attempt, b: Attempt) => a.practisedAt - b.practisedAt ||
  (a.operationId < b.operationId ? -1 : a.operationId > b.operationId ? 1 : 0);

function applyAttempt(progress: CharacterWritingProgress, attempt: Attempt) {
  const { characterId, outcome, practisedAt } = attempt;
  const next = recordCharacterWritingOutcome(progress, characterId, outcome, practisedAt);
  const previous = progress[characterId];
  // Old browser totals have no history to replay. Earlier distinct operations still count,
  // but cannot replace the more recent imported outcome, recall streak or review time.
  if (next === progress && previous?.lastPractisedAt > practisedAt) {
    return { ...progress, [characterId]: { ...previous, attempts: Math.min(Number.MAX_SAFE_INTEGER, previous.attempts + 1) } };
  }
  return next;
}

/** Call with a locked account. Replay a glyph only for a late result or an extended legacy baseline. */
export async function planCharacterWritingUpdate(
  state: State, submission: Submission, existing: Attempt[],
  readPast: (ids: string[]) => Promise<Attempt[]>,
) {
  let progress = state.progress, baseline = state.baseline;
  const receipts = new Map(existing.map(a => [a.operationId, a]));
  const newAttempts: Attempt[] = [], acceptedOperationIds: string[] = [];
  for (const attempt of submission.attempts) {
    const previous = receipts.get(attempt.operationId);
    if (previous && !sameAttempt(previous, attempt)) return conflict();
    if (!previous) newAttempts.push(attempt);
    acceptedOperationIds.push(attempt.operationId);
  }
  // Legacy snapshots have no event IDs. Prefill missing glyphs; never replace unrelated DB-only
  // progress. If a still-open old tab extends a previously imported baseline on both monotonic
  // markers, rebuild using the new baseline AND the independent, durable v2 attempts.
  let legacyAccepted = submission.legacy !== undefined;
  const late = new Set<string>();
  for (const [id, entry] of Object.entries(submission.legacy ?? {})) {
    if (!Object.hasOwn(progress, id)) {
      baseline = { ...baseline, [id]: entry };
      progress = { ...progress, [id]: entry };
    } else {
      const prior = baseline[id];
      if (prior && sameWritingEntry(prior, entry)) continue; // response may have been lost
      if (prior && entry.attempts > prior.attempts && entry.lastPractisedAt > prior.lastPractisedAt) {
        baseline = { ...baseline, [id]: entry };
        late.add(id);
      } else {
        // Neither append nor discard an ambiguous cloud/browser overlap. The client retains it
        // on disk, but independent v2 operations and non-conflicting glyph imports still commit.
        legacyAccepted = false;
      }
    }
  }
  for (const a of newAttempts) if (progress[a.characterId]?.lastPractisedAt >= a.practisedAt) late.add(a.characterId);
  if (late.size) {
    const history = await readPast([...late]);
    // Rebuild only affected glyphs from the imported baseline and chronological event receipts.
    const restored = { ...progress };
    for (const id of late) {
      if (baseline[id]) restored[id] = baseline[id];
      else delete restored[id];
    }
    progress = [...history, ...newAttempts.filter(a => late.has(a.characterId))].sort(compareAttempts).reduce(applyAttempt, restored);
  }
  for (const a of newAttempts.filter(a => !late.has(a.characterId)).sort(compareAttempts)) progress = applyAttempt(progress, a);
  return {
    progress, baseline, revision: state.revision + Number(progress !== state.progress),
    newAttempts, acceptedOperationIds, legacyAccepted,
  };
}

const storedEntry = { operationId: true, characterId: true, outcome: true, practisedAt: true } as const;
function fromRow(row: { operationId: string; characterId: string; outcome: string; practisedAt: Date }): Attempt {
  // The migration enforces a three-value grade constraint; this also fails closed if the schema drifts.
  if (!grade(row.outcome)) throw new Error('Unexpected stored writing grade');
  return { ...row, outcome: row.outcome, practisedAt: row.practisedAt.getTime() };
}
const asProgress = (v: Prisma.JsonValue): CharacterWritingProgress => v as CharacterWritingProgress;

export async function readCharacterWritingProgress(db: Pick<PrismaClient, 'user'>, userId: string): Promise<Snapshot> {
  const user = await db.user.findFirst({
    where: { id: userId, deletedAt: null },
    select: { characterWritingState: { select: { progress: true, revision: true } } },
  });
  if (!user) return forbidden();
  const state = user.characterWritingState;
  return state ? { progress: asProgress(state.progress), revision: state.revision } : { progress: {}, revision: 0 };
}

export async function saveCharacterWritingProgress(db: Pick<PrismaClient, '$transaction'>, userId: string, raw: unknown, now = Date.now()) {
  const body = parseWritingProgressRequest(raw, now);
  if (body.accountId !== userId) throw new RequestValidationError('The signed-in account changed.', 403);
  return db.$transaction(async tx => {
    // Serialize this account's writers (including first-writes) and a concurrent account deletion.
    // READ COMMITTED ensures a waiter sees the preceding writer's state and receipts after acquiring the lock.
    const active = await tx.$queryRaw<{ id: string }[]>`
      SELECT "id" FROM "users" WHERE "id" = ${userId} AND "deletedAt" IS NULL FOR UPDATE
    `;
    if (!active.length) return forbidden();
    const row = await tx.characterWritingState.findUnique({
      where: { userId }, select: { progress: true, baseline: true, revision: true },
    });
    const state = row ? { progress: asProgress(row.progress), baseline: asProgress(row.baseline), revision: row.revision } : EMPTY;
    const ids = body.attempts.map(a => a.operationId);
    const existing = !ids.length ? [] : await tx.characterWritingOperation.findMany({
      where: { userId, operationId: { in: ids } }, select: storedEntry,
    });
    const result = await planCharacterWritingUpdate(state, body, existing.map(fromRow), async glyphs => {
      const rows = await tx.characterWritingOperation.findMany({ where: { userId, characterId: { in: glyphs } }, select: storedEntry });
      return rows.map(fromRow);
    });
    if (result.revision !== state.revision) {
      const data = { progress: result.progress, baseline: result.baseline, revision: result.revision };
      await tx.characterWritingState.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      if (result.newAttempts.length) await tx.characterWritingOperation.createMany({
        data: result.newAttempts.map(a => ({ ...a, userId, practisedAt: new Date(a.practisedAt) })),
      });
    }
    return { progress: result.progress, revision: result.revision, acceptedOperationIds: result.acceptedOperationIds, legacyAccepted: result.legacyAccepted };
  }, { isolationLevel: 'ReadCommitted' });
}
