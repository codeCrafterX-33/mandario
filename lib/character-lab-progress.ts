/** Writing recall is distinct from knowing a vocabulary word. Never store stroke or pointer data. */
export type CharacterWritingOutcome = 'unaided' | 'assisted' | 'missed' | 'ungraded';
type ScoredOutcome = Exclude<CharacterWritingOutcome, 'ungraded'>;

export type CharacterWritingEntry = {
  outcome: ScoredOutcome;
  attempts: number;
  unaidedStreak: number;
  lastPractisedAt: number;
  nextReviewAt: number;
};
export type CharacterWritingProgress = Record<string, CharacterWritingEntry>;

const DAY = 86_400_000;
const REVIEW_DAYS = [1, 3, 7, 14, 30] as const;
const MAX_TIMESTAMP = 8_640_000_000_000_000;
const SESSION_SIZE = 5;

function validId(id: unknown): id is string {
  return typeof id === 'string' && id.length > 0 && id.length <= 128 && id === id.trim() &&
    !(id in Object.prototype);
}

function isScored(value: unknown): value is ScoredOutcome {
  return value === 'unaided' || value === 'assisted' || value === 'missed';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function natural(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function isTimestamp(value: unknown): value is number {
  return natural(value) && value <= MAX_TIMESTAMP;
}

function readEntry(value: unknown): CharacterWritingEntry | undefined {
  if (!isRecord(value)) return;
  const { outcome, attempts, unaidedStreak, lastPractisedAt, nextReviewAt } = value;
  if (!isScored(outcome) || !natural(attempts) || attempts === 0 ||
    !natural(unaidedStreak) || unaidedStreak > attempts ||
    (outcome === 'unaided') !== (unaidedStreak > 0) ||
    !isTimestamp(lastPractisedAt) || !isTimestamp(nextReviewAt) || nextReviewAt < lastPractisedAt) return;
  return { outcome, attempts, unaidedStreak, lastPractisedAt, nextReviewAt };
}

function cleanEntries(value: unknown): CharacterWritingProgress {
  const entries: CharacterWritingProgress = {};
  if (isRecord(value)) {
    for (const [id, item] of Object.entries(value)) {
      if (!validId(id)) continue;
      const entry = readEntry(item);
      if (entry) entries[id] = entry;
    }
  }
  return entries;
}

export function characterWritingStorageKey(userId: string | null): string | null {
  return typeof userId === 'string' && userId.trim() ? 'mandario:character-writing:v1:' + JSON.stringify(userId) : null;
}

export function parseCharacterWritingProgress(raw: string | null): CharacterWritingProgress {
  if (!raw) return {};
  try {
    const data: unknown = JSON.parse(raw);
    return isRecord(data) && data.version === 1 ? cleanEntries(data.entries) : {};
  } catch {
    return {};
  }
}

export function serializeCharacterWritingProgress(progress: CharacterWritingProgress): string {
  return JSON.stringify({ version: 1, entries: cleanEntries(progress) });
}

export function isWritingReviewDue(entry: CharacterWritingEntry | undefined, now = Date.now()): boolean {
  return !!entry && isTimestamp(entry.nextReviewAt) && isTimestamp(now) && entry.nextReviewAt <= now;
}

export function recordCharacterWritingOutcome(
  progress: CharacterWritingProgress, id: string, outcome: CharacterWritingOutcome, now = Date.now(),
): CharacterWritingProgress {
  if (!validId(id) || !isScored(outcome) || !isTimestamp(now)) return progress;
  const previous = readEntry(progress[id]);
  if (previous && previous.lastPractisedAt > now) return progress; // Do not overwrite newer evidence.
  const earlyRepeat = outcome === 'unaided' && previous?.outcome === 'unaided' && previous.nextReviewAt > now;
  const unaidedStreak = outcome !== 'unaided' ? 0 : earlyRepeat ? previous.unaidedStreak :
    Math.min(Number.MAX_SAFE_INTEGER, (previous?.unaidedStreak ?? 0) + 1);
  const interval = outcome === 'unaided' ? DAY * REVIEW_DAYS[Math.min(unaidedStreak, REVIEW_DAYS.length) - 1] :
    (outcome === 'assisted' ? 30 : 10) * 60_000;
  return {
    ...progress,
    [id]: {
      outcome, attempts: Math.min(Number.MAX_SAFE_INTEGER, (previous?.attempts ?? 0) + 1),
      unaidedStreak, lastPractisedAt: now,
      nextReviewAt: earlyRepeat ? previous.nextReviewAt : Math.min(MAX_TIMESTAMP, now + interval),
    },
  };
}

/** Deterministic session: oldest due first, room for a new character, then optional early practice. */
export function createCharacterWritingSession(
  scopeIds: readonly string[], progress: CharacterWritingProgress, now = Date.now(),
): string[] {
  const due: string[] = [], fresh: string[] = [], early: string[] = [];
  for (const id of new Set(scopeIds)) {
    if (!validId(id)) continue;
    const entry = readEntry(progress[id]);
    if (!entry) fresh.push(id);
    else if (isWritingReviewDue(entry, now)) due.push(id);
    else early.push(id);
  }
  const byReview = (a: string, b: string) => progress[a].nextReviewAt - progress[b].nextReviewAt;
  due.sort(byReview);
  early.sort(byReview);
  const dueCount = SESSION_SIZE - Number(fresh.length > 0);
  return [...due.slice(0, dueCount), ...fresh, ...early].slice(0, SESSION_SIZE);
}

/** An ungraded pass makes no claim about writing ability; a later unaided success resolves a retry. */
export function getWritingRetryIds(results: readonly { id: string; outcome: CharacterWritingOutcome }[]): string[] {
  const retries = new Set<string>();
  for (const { id, outcome } of results) {
    if (!validId(id) || !isScored(outcome)) continue;
    if (outcome === 'unaided') retries.delete(id);
    else retries.add(id);
  }
  return [...retries];
}
