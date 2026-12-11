import {
  characterWritingStorageKey, parseCharacterWritingProgress, recordCharacterWritingOutcome,
  type CharacterWritingOutcome, type CharacterWritingProgress,
} from './character-lab-progress';

export type CharacterWritingSyncStatus = 'disabled' | 'loading' | 'synced' | 'pending' | 'unavailable';
export type WritingAttempt = {
  operationId: string;
  characterId: string;
  outcome: Exclude<CharacterWritingOutcome, 'ungraded'>;
  practisedAt: number;
};
export type WritingWrite = { accountId: string; attempts: WritingAttempt[]; legacy?: CharacterWritingProgress };
export type WritingTransport = (accountId: string, write: WritingWrite | undefined, signal: AbortSignal) => Promise<unknown>;
type StorageLike = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;
type Dependencies = { storage: () => StorageLike | null; request: WritingTransport; newId: () => string };
type Snapshot = {
  progress: CharacterWritingProgress; ready: boolean; status: CharacterWritingSyncStatus;
  hasUndurableChanges: boolean; legacyConflict: boolean; shouldRetry: boolean; syncDelayed: boolean;
};
type Legacy = { raw: string; progress: CharacterWritingProgress };
const glyph = /^\p{Script=Han}$/u;
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isObject = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const limit = 20;

export function parseWritingAttempt(x: unknown): WritingAttempt | null {
  if (!isObject(x)) return null;
  const { operationId, characterId, outcome, practisedAt } = x;
  if (typeof operationId !== 'string' || !uuid.test(operationId) || typeof characterId !== 'string' || !glyph.test(characterId) ||
      (outcome !== 'unaided' && outcome !== 'assisted' && outcome !== 'missed') || typeof practisedAt !== 'number' ||
      !Number.isSafeInteger(practisedAt) || practisedAt < 0 || practisedAt > 8_640_000_000_000_000) return null;
  return { operationId, characterId, outcome, practisedAt };
}

function parseProgress(x: unknown): CharacterWritingProgress | null {
  if (!isObject(x) || !Object.keys(x).every(key => glyph.test(key))) return null;
  const parsed = parseCharacterWritingProgress(JSON.stringify({ version: 1, entries: x }));
  return Object.keys(parsed).length === Object.keys(x).length ? parsed : null;
}

function parseLegacy(raw: string | null): Legacy | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    const progress = isObject(data) && data.version === 1 ? parseProgress(data.entries) : null;
    return progress ? { raw, progress } : null;
  } catch { return null; }
}

function browserOperationId(): string {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  // getRandomValues also works on a phone using the Mac's non-HTTPS development address.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, x => x.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

const endpoint = '/api/learn/characters/progress';
const browserRequest: WritingTransport = async (accountId, write, signal) => {
  // Unblock offline practice even if a proxy never answers the first request.
  const deadline = new AbortController();
  const abort = () => deadline.abort();
  if (signal.aborted) abort();
  else signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(abort, 12_000);
  try {
    const response = await fetch(write ? endpoint : endpoint + '?' + new URLSearchParams({ accountId }), {
      method: write ? 'POST' : 'GET', credentials: 'same-origin', cache: 'no-store', signal: deadline.signal,
      ...(write ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(write) } : {}),
    });
    if (!response.ok) throw new Error('Writing progress request failed');
    return await response.json();
  } finally {
    clearTimeout(timer);
    signal.removeEventListener('abort', abort);
  }
};

const defaultDependencies: Dependencies = {
  storage: () => window.localStorage,
  newId: browserOperationId,
  request: browserRequest,
};

/** One instance per mounted account. The only persistent client state is its unacknowledged work. */
export class CharacterWritingSync {
  readonly progressRef: { current: CharacterWritingProgress } = { current: {} };
  private readonly legacyKey: string | null;
  private readonly prefix: string;
  private readonly listeners = new Set<() => void>();
  private readonly queue = new Map<string, { attempt: WritingAttempt; durable: boolean }>();
  private readonly ackedRemnants = new Set<string>();
  private canonical: CharacterWritingProgress = {};
  private revision = -1;
  private legacy: Legacy | null = null;
  private acknowledgedLegacy: string | null = null;
  private declinedLegacy: string | null = null;
  private scope: AbortController | null = null;
  private flight: Promise<void> | null = null;
  private failed = false;
  private ready: boolean;
  private snapshot: Snapshot;

  constructor(private readonly accountId: string | null, private readonly deps: Dependencies = defaultDependencies) {
    this.legacyKey = characterWritingStorageKey(accountId);
    this.prefix = 'mandario:character-writing:pending:v1:' + JSON.stringify(accountId) + ':';
    this.ready = !this.legacyKey;
    this.snapshot = { progress: this.progressRef.current, ready: this.ready,
      status: this.legacyKey ? 'loading' : 'disabled', hasUndurableChanges: false, legacyConflict: false, shouldRetry: false, syncDelayed: false };
  }

  getSnapshot = () => this.snapshot;
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };
  ownsStorageKey = (key: string | null) => !!this.legacyKey && (key === null || key === this.legacyKey || key.startsWith(this.prefix));

  start() {
    if (!this.scope) this.scope = new AbortController();
    return this.sync();
  }

  stop() {
    this.scope?.abort();
    this.scope = null;
    this.flight = null;
  }

  recordOutcome = (characterId: string, outcome: CharacterWritingOutcome, practisedAt = Date.now()) => {
    if (!this.scope || outcome === 'ungraded' || !glyph.test(characterId)) return;
    if (!this.accountId || !this.legacyKey) {
      // Preview scores can guide this session, but aren't read, sent or persisted.
      this.canonical = recordCharacterWritingOutcome(this.canonical, characterId, outcome, practisedAt);
      this.publish();
      return;
    }
    const attempt = parseWritingAttempt({ operationId: this.deps.newId(), characterId, outcome, practisedAt });
    if (!attempt) return;
    this.queue.set(attempt.operationId, { attempt, durable: this.persist(attempt) });
    this.publish(); // Keep progressRef synchronous for rapid transitions between practice cards.
    void this.sync();
  };

  sync = (): Promise<void> => {
    if (!this.accountId || !this.legacyKey || !this.scope) return Promise.resolve();
    this.restore();
    if (this.flight) return this.flight;
    const scope = this.scope;
    this.flight = this.run(scope.signal, this.accountId).finally(() => {
      if (this.scope === scope) this.flight = null;
    });
    return this.flight;
  };

  private persist(attempt: WritingAttempt) {
    try {
      const store = this.deps.storage();
      if (!store) return false;
      // One key per operation: concurrent tabs never overwrite each other's queues.
      store.setItem(this.prefix + attempt.operationId, JSON.stringify(attempt));
      return true;
    } catch { return false; }
  }

  private restore() {
    if (!this.legacyKey) return;
    try {
      const store = this.deps.storage();
      if (!store) return;
      const raw = store.getItem(this.legacyKey);
      this.legacy = raw === this.acknowledgedLegacy ? null : parseLegacy(raw);
      for (let i = 0; i < store.length; i++) {
        const key = store.key(i);
        if (!key?.startsWith(this.prefix)) continue;
        const operationId = key.slice(this.prefix.length);
        if (this.ackedRemnants.has(operationId) || this.queue.get(operationId)?.durable) continue;
        try {
          const attempt = parseWritingAttempt(JSON.parse(store.getItem(key) ?? 'null'));
          if (attempt && attempt.operationId === operationId) this.queue.set(operationId, { attempt, durable: true });
        } catch { /* A malformed local item cannot poison a valid batch. */ }
      }
      for (const id of this.ackedRemnants) {
        try { store.removeItem(this.prefix + id); this.ackedRemnants.delete(id); } catch { /* Retry local cleanup next time. */ }
      }
      for (const item of this.queue.values()) if (!item.durable) item.durable = this.persist(item.attempt);
    } catch { /* Storage access is optional; unsaved memory work is still reported and retried. */ }
  }

  private orderedAttempts() {
    return [...this.queue.values()].map(x => x.attempt)
      .sort((a, b) => a.practisedAt - b.practisedAt || a.operationId.localeCompare(b.operationId));
  }

  private acknowledgeLegacy(legacy: Legacy) {
    this.acknowledgedLegacy = legacy.raw;
    this.legacy = null;
    try {
      const store = this.deps.storage();
      if (this.legacyKey && store?.getItem(this.legacyKey) === legacy.raw) store.removeItem(this.legacyKey);
    } catch { /* Retrying the same snapshot is safe, including after a reload. */ }
  }

  private async run(signal: AbortSignal, accountId: string) {
    let first = true;
    try {
      while (!signal.aborted) {
        const legacy = this.legacy?.raw === this.declinedLegacy ? null : this.legacy;
        const attempts = this.orderedAttempts().slice(0, limit);
        const writing = !!legacy || attempts.length > 0;
        if (!first && !writing) break;
        first = false;
        this.publish();
        const response = await this.deps.request(accountId, writing
          ? { accountId, attempts, ...(legacy ? { legacy: legacy.progress } : {}) } : undefined, signal);
        if (signal.aborted) return; // A stale account may not publish data or clear even its own browser queue.
        if (!isObject(response) || ('accountId' in response && response.accountId !== accountId) ||
            typeof response.revision !== 'number' || !Number.isSafeInteger(response.revision) || response.revision < 0) {
          throw new Error('Invalid writing response');
        }
        const progress = parseProgress(response.progress);
        if (!progress || response.revision < this.revision) throw new Error('Missing or stale writing progress');
        const ids = response.acceptedOperationIds;
        if (writing && (!Array.isArray(ids) || !ids.every(x => typeof x === 'string') || typeof response.legacyAccepted !== 'boolean')) {
          throw new Error('Missing writing acknowledgement');
        }
        this.canonical = progress; this.revision = response.revision;
        this.ready = true; this.failed = false;
        if (writing) {
          const accepted = new Set(ids as string[]);
          for (const { operationId } of attempts) {
            if (!accepted.has(operationId)) continue;
            this.queue.delete(operationId);
            this.ackedRemnants.add(operationId); // Clean up on restore without reposting if local deletion fails.
          }
          if (legacy) {
            if (response.legacyAccepted) this.acknowledgeLegacy(legacy);
            else this.declinedLegacy = legacy.raw; // Keep bytes for recovery; do not block independently safe new writes.
          }
          if (attempts.some(a => !accepted.has(a.operationId))) {
            // Never spin on partial acknowledgements or silently discard their unconfirmed work.
            this.failed = true;
            break;
          }
        }
        this.restore(); // Include attempts/legacy changes received from this or other tabs during I/O.
      }
    } catch {
      if (!signal.aborted) { this.failed = true; this.ready = true; }
    } finally {
      if (!signal.aborted) this.publish();
    }
  }

  private publish() {
    const local = this.legacy?.progress;
    const legacyConflict = !!this.legacy && this.legacy.raw === this.declinedLegacy;
    let progress: CharacterWritingProgress = this.canonical;
    if (local) {
      progress = { ...progress };
      for (const [key, entry] of Object.entries(local)) {
        if (!progress[key] || (!legacyConflict && entry.lastPractisedAt > progress[key].lastPractisedAt)) progress[key] = entry;
      }
    }
    for (const a of this.orderedAttempts()) progress = recordCharacterWritingOutcome(progress, a.characterId, a.outcome, a.practisedAt);
    const hasUndurableChanges = [...this.queue.values()].some(a => !a.durable);
    const pending = (!!this.legacy && !legacyConflict) || this.queue.size > 0;
    const status: CharacterWritingSyncStatus = !this.legacyKey ? 'disabled' : hasUndurableChanges ? 'unavailable'
      : pending ? 'pending' : this.failed || legacyConflict ? 'unavailable' : this.ready ? 'synced' : 'loading';
    this.progressRef.current = progress;
    this.snapshot = {
      progress, status, ready: this.ready, hasUndurableChanges, legacyConflict, shouldRetry: this.failed || pending,
      syncDelayed: this.failed && pending && !hasUndurableChanges,
    };
    this.listeners.forEach(listener => listener());
  }
}
