import type { SavedWordEntry } from './chinese-tones';

export type CourseWordWrite = { type: 'word'; action: 'save' | 'remove'; word: SavedWordEntry };
type Entry = { id: string; at: number; write: CourseWordWrite };
type OutboxStorage = Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem' | 'removeItem'>;

export function isCourseWordWrite(value: unknown): value is CourseWordWrite {
  if (!value || typeof value !== 'object' || !('type' in value) || value.type !== 'word' ||
      !('action' in value) || (value.action !== 'save' && value.action !== 'remove') ||
      !('word' in value) || !value.word || typeof value.word !== 'object') return false;
  const { word } = value;
  return 'hanzi' in word && typeof word.hanzi === 'string' && !!word.hanzi.trim() &&
    'pinyin' in word && typeof word.pinyin === 'string' && 'meaning' in word && typeof word.meaning === 'string';
}

export function applyCourseWordWrites(words: SavedWordEntry[], writes: readonly CourseWordWrite[]) {
  const byHanzi = new Map(words.map(word => [word.hanzi, word]));
  for (const { action, word } of writes) {
    if (action === 'save') byHanzi.set(word.hanzi, word);
    else byHanzi.delete(word.hanzi);
  }
  return [...byHanzi.values()];
}

function readEntry(raw: string | null): Entry | null {
  try {
    const value = JSON.parse(raw ?? 'null');
    return value && typeof value.id === 'string' && Number.isFinite(value.at) && isCourseWordWrite(value.write)
      ? value : null;
  } catch { return null; }
}

/** One entry per account and word: toggles are absolute, and later edits supersede earlier ones. */
export class CourseWordOutbox {
  private static readonly active = new Map<string, Promise<void>>();
  private readonly prefix: string;
  private readonly fallback = new Map<string, Entry>();
  private running: Promise<void> | null = null;

  constructor(userId: string, private storage: () => OutboxStorage) {
    this.prefix = `mandario:word-outbox:v1:${JSON.stringify(userId)}:`;
  }

  enqueue(write: CourseWordWrite) {
    const key = this.prefix + JSON.stringify(write.word.hanzi);
    const entry = { id: globalThis.crypto.randomUUID(), at: Date.now(), write };
    try {
      this.storage().setItem(key, JSON.stringify(entry));
      this.fallback.delete(key);
    } catch {
      this.fallback.set(key, entry);
    }
  }

  private entries() {
    const entries = new Map<string, Entry>();
    try {
      const storage = this.storage();
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key?.startsWith(this.prefix)) continue;
        const value = readEntry(storage.getItem(key));
        if (value) entries.set(key, value);
      }
    } catch {
      // Still allow online writes if browser storage is blocked.
    }
    for (const [key, entry] of this.fallback) {
      const persisted = entries.get(key);
      if (persisted && persisted.at > entry.at) this.fallback.delete(key);
      else entries.set(key, entry);
    }
    return [...entries].sort(([, a], [, b]) => a.at - b.at);
  }

  pending() {
    return this.entries().map(([, entry]) => entry.write);
  }

  hasUndurableWrites() {
    return this.fallback.size > 0;
  }

  flush(send: (write: CourseWordWrite) => Promise<void>, exclusive?: (task: () => Promise<void>) => Promise<void>) {
    if (this.running) return this.running;
    const drain = async () => {
      for (;;) {
        // Each key holds only the latest absolute intent for that word. Removing
        // other words first frees room without reordering edits to the same word.
        const entries = this.entries();
        const next = entries.find(([, entry]) => entry.write.action === 'remove') ?? entries[0];
        if (!next) return;
        const [key, entry] = next;
        try {
          await send(entry.write);
        } catch (error) {
          // A removal may have been queued while a full-bank addition was in flight.
          // Keep that addition, drain the removal, then retry it.
          if (entry.write.action === 'save' && this.entries().some(([, pending]) => pending.write.action === 'remove')) continue;
          throw error;
        }
        try {
          const storage = this.storage();
          const persisted = readEntry(storage.getItem(key));
          if (persisted?.id === entry.id ||
              (this.fallback.get(key)?.id === entry.id && persisted && persisted.at <= entry.at)) {
            storage.removeItem(key);
          }
        } catch {
          // Do not spin on an acknowledgement that cannot be removed.
          if (this.fallback.get(key)?.id !== entry.id) throw new Error('Could not clear the saved word from browser storage.');
        }
        if (this.fallback.get(key)?.id === entry.id) this.fallback.delete(key);
      }
    };
    // Enforce one drain across remounts in this document, even without Web Locks.
    const previous = CourseWordOutbox.active.get(this.prefix);
    const run = exclusive ? () => exclusive(drain) : drain;
    const task = (previous ? previous.then(run, run) : run()).finally(() => {
      this.running = null;
      if (CourseWordOutbox.active.get(this.prefix) === task) CourseWordOutbox.active.delete(this.prefix);
    });
    CourseWordOutbox.active.set(this.prefix, task);
    this.running = task;
    return task;
  }
}
