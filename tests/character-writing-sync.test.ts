import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CharacterWritingSync, parseWritingAttempt, type WritingTransport, type WritingWrite,
} from '../lib/character-writing-sync';
import {
  characterWritingStorageKey, recordCharacterWritingOutcome as score, serializeCharacterWritingProgress,
  type CharacterWritingProgress,
} from '../lib/character-lab-progress';

class MemoryStorage {
  values = new Map<string, string>();
  reads: string[] = [];
  denyWrites = false;
  get length() { return this.values.size; }
  key(i: number) { return [...this.values.keys()][i] ?? null; }
  getItem(key: string) { this.reads.push(key); return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { if (this.denyWrites) throw new Error('disk full'); this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

let sequence = 0;
const id = () => `00000000-0000-4000-8000-${(++sequence).toString(16).padStart(12, '0')}`;
const offline: WritingTransport = async () => { throw new Error('unreachable'); };
function simulatedServer() {
  let progress: CharacterWritingProgress = {};
  let revision = 0;
  const receipts = new Set<string>();
  const posted: WritingWrite[] = [];
  const request: WritingTransport = async (accountId, write) => {
    if (!write) return { accountId, progress, revision };
    posted.push(write);
    if (write.legacy) {
      for (const [key, entry] of Object.entries(write.legacy)) {
        if (!progress[key] || progress[key].lastPractisedAt < entry.lastPractisedAt) {
          progress = { ...progress, [key]: entry }; revision++;
        }
      }
    }
    for (const action of write.attempts) {
      if (receipts.has(action.operationId)) continue;
      receipts.add(action.operationId);
      progress = score(progress, action.characterId, action.outcome, action.practisedAt);
      revision++;
    }
    return { accountId, progress, revision, acceptedOperationIds: write.attempts.map(a => a.operationId), legacyAccepted: !!write.legacy };
  };
  return { request, posted, receipts };
}
function create(accountId: string | null, storage: MemoryStorage, request: WritingTransport) {
  return new CharacterWritingSync(accountId, { storage: () => storage, request, newId: id });
}
function gate() { let open!: () => void; const wait = new Promise<void>(resolve => {open = resolve;}); return { wait, open }; }

test('pending attempts parse only id, single character, score, timestamp; never transmit raw input', () => {
  const good = { operationId: id(), characterId: '水', outcome: 'unaided', practisedAt: 102 };
  assert.deepEqual(parseWritingAttempt({ ...good, strokes: [[0, 1]] }), good);
  for (const bad of [null, { ...good, characterId: '一 二' }, { ...good, operationId: 'broken' },
    { ...good, outcome: 'ungraded' }, { ...good, practisedAt: -5 }]) {
    assert.equal(parseWritingAttempt(bad), null);
  }
});

test('an offline score survives remount, posts the same ID and leaves no confirmed browser summary', async () => {
  const store = new MemoryStorage();
  const first = create('A', store, offline);
  await first.start();
  assert.equal(first.getSnapshot().ready, true);
  assert.equal(first.getSnapshot().status, 'unavailable');
  first.recordOutcome('水', 'unaided', 100);
  first.recordOutcome('火', 'ungraded', 100);
  await first.sync();
  assert.equal(first.getSnapshot().status, 'pending');
  assert.equal(first.getSnapshot().syncDelayed, true);
  assert.equal(first.progressRef.current.水.attempts, 1);
  assert.equal(store.length, 1);
  first.stop();
  const server = simulatedServer();
  const second = create('A', store, server.request);
  await second.start();
  assert.equal(second.getSnapshot().status, 'synced');
  assert.equal(second.getSnapshot().syncDelayed, false);
  assert.equal(second.progressRef.current.水.attempts, 1);
  assert.equal(store.length, 0);
  assert.equal(server.posted.length, 1);
  assert.equal(server.posted[0].accountId, 'A');
});

test('a committed POST whose response was lost is retried without double counting', async () => {
  const store = new MemoryStorage(), server = simulatedServer();
  const first = create('A', store, async (account, write, signal) => {
    const result = await server.request(account, write, signal);
    if (write) throw new Error('response lost');
    return result;
  });
  await first.start();
  first.recordOutcome('水', 'unaided', 100);
  await first.sync(); first.stop();
  const second = create('A', store, server.request);
  await second.start();
  assert.equal(server.posted.length, 2);
  assert.equal(server.posted[0].attempts[0].operationId, server.posted[1].attempts[0].operationId);
  assert.equal(second.progressRef.current.水.attempts, 1);
  assert.equal(store.length, 0);
});

test('an acknowledgement cannot clear a second score created while the first POST is in flight', async () => {
  const store = new MemoryStorage(), server = simulatedServer(), firstPost = gate(), release = gate(), secondPost = gate(), end = gate();
  let writes = 0;
  const client = create('A', store, async (account, write, signal) => {
    if (write && ++writes === 1) {firstPost.open(); await release.wait;}
    else if (write) {secondPost.open(); await end.wait;}
    return server.request(account, write, signal);
  });
  await client.start();
  client.recordOutcome('水', 'unaided', 100);
  await firstPost.wait;
  client.recordOutcome('火', 'assisted', 102);
  release.open(); await secondPost.wait;
  assert.equal(store.length, 1);
  assert.equal(client.progressRef.current.火.attempts, 1);
  assert.equal(client.progressRef.current.水.attempts, 1);
  end.open(); await client.sync();
  assert.equal(store.length, 0);
  assert.equal(client.getSnapshot().status, 'synced');
});

test('legacy removal requires explicit acknowledgement of the unchanged scoped snapshot', async () => {
  const store = new MemoryStorage(), server = simulatedServer(), started = gate(), release = gate();
  const key = characterWritingStorageKey('A')!, other = characterWritingStorageKey('B')!;
  const early = score({}, '木', 'unaided', 100), later = score(early, '火', 'missed', 200);
  store.setItem(key, serializeCharacterWritingProgress(early)); store.setItem(other, 'private-to-B');
  let writes = 0;
  const client = create('A', store, async (account, write, signal) => {
    const result = await server.request(account, write, signal);
    if (write && ++writes === 1) { started.open(); await release.wait; }
    if (writes > 1) return { ...(result as object), legacyAccepted: false };
    return result;
  });
  const task = client.start();
  await started.wait;
  store.setItem(key, serializeCharacterWritingProgress(later));
  release.open(); await task;
  assert.equal(store.getItem(key), serializeCharacterWritingProgress(later));
  assert.ok(!store.reads.includes(other));
  client.stop();
  const next = create('A', store, server.request);
  await next.start();
  assert.equal(store.getItem(key), null);
  assert.equal(store.getItem(other), 'private-to-B');
  assert.equal(next.progressRef.current.木.attempts, 1);
  assert.equal(next.progressRef.current.火.outcome, 'missed');
});

test('a switched account never reads, displays, posts or acknowledges the old account’s data', async () => {
  const store = new MemoryStorage(), server = simulatedServer(), started = gate(), release = gate();
  const a = create('A', store, async (account, write, signal) => {
    const result = await server.request(account, write, signal);
    if (write) { started.open(); await release.wait; }
    return result;
  });
  await a.start();
  a.recordOutcome('水', 'unaided', 100); await started.wait;
  const oldTask = a.sync();
  const scopedPending = store.key(0)!; a.stop(); store.reads = [];
  const bServer = simulatedServer(), b = create('B', store, bServer.request);
  await b.start();
  release.open(); await oldTask;
  assert.deepEqual(b.progressRef.current, {});
  assert.equal(bServer.posted.length, 0);
  assert.ok(!store.reads.includes(scopedPending));
  assert.equal(store.length, 1);
  // Even if auth switches outside React, an explicit response for a different account is ignored.
  const wrong = create('B', store, async () => ({ accountId: 'A', progress: score({}, '水', 'unaided', 100), revision: 1 }));
  await wrong.start();
  assert.deepEqual(wrong.progressRef.current, {});
  assert.equal(wrong.getSnapshot().status, 'unavailable');
});

test('private or full storage only keeps an unacknowledged change in memory, then retries it', async () => {
  const store = new MemoryStorage(); store.denyWrites = true;
  const server = simulatedServer(); let online = false;
  const client = create('A', store, (...args) => online ? server.request(...args) : offline(...args));
  await client.start();
  client.recordOutcome('口', 'missed', 104);
  await client.sync();
  assert.equal(store.length, 0);
  assert.equal(client.progressRef.current.口.outcome, 'missed');
  assert.equal(client.getSnapshot().status, 'unavailable');
  assert.equal(client.getSnapshot().hasUndurableChanges, true);
  online = true; await client.sync();
  assert.equal(client.getSnapshot().status, 'synced');
  assert.equal(client.getSnapshot().hasUndurableChanges, false);
  assert.equal(server.receipts.size, 1);
});

test('preview does not touch storage or network; ungraded outcomes do not score', async () => {
  const store = new MemoryStorage(); let calls = 0;
  const client = create(null, store, async () => {calls++; throw new Error();});
  await client.start(); client.recordOutcome('木', 'ungraded', 100); await client.sync();
  assert.equal(calls, 0); assert.deepEqual(store.reads, []); assert.deepEqual(client.progressRef.current, {});
  assert.equal(client.getSnapshot().status, 'disabled');
});

test('failed cleanup cannot replay a confirmed queue item in a tight request loop', async () => {
  const store = new MemoryStorage(), server = simulatedServer();
  const remove = store.removeItem.bind(store); let cleanupAttempts = 0;
  store.removeItem = key => {
    if (++cleanupAttempts <= 2) throw new Error('temporary permission error');
    remove(key);
  };
  const client = create('A', store, server.request);
  await client.start(); client.recordOutcome('木', 'assisted', 100); await client.sync();
  await client.sync();
  assert.equal(server.posted.length, 1);
  assert.equal(client.progressRef.current.木.attempts, 1);
  assert.equal(client.getSnapshot().status, 'synced');
});

test('an unresolved legacy overlap remains on disk without blocking fresh writing or posting it every retry', async () => {
  const store = new MemoryStorage(), server = simulatedServer();
  const key = characterWritingStorageKey('A')!, legacyRaw = serializeCharacterWritingProgress(score({}, '木', 'assisted', 90));
  store.setItem(key, legacyRaw);
  const supplied: boolean[] = [];
  const client = create('A', store, async (accountId, write, signal) => {
    if (write) supplied.push(!!write.legacy);
    const remote = await server.request(accountId, write && { ...write, legacy: undefined }, signal);
    return write ? { ...(remote as object), legacyAccepted: false } : remote;
  });
  await client.start(); await client.sync();
  client.recordOutcome('水', 'unaided', 110); await client.sync();
  assert.equal(store.getItem(key), legacyRaw);
  assert.equal(server.posted.length, 2);
  assert.deepEqual(supplied, [true, false]);
  assert.equal(server.receipts.size, 1);
  assert.equal(client.getSnapshot().legacyConflict, true);
  assert.equal(client.getSnapshot().shouldRetry, false);
  assert.equal(client.progressRef.current.水.outcome, 'unaided');
});

test('two tabs writing offline keep both operations; publishing them from either cannot double-count', async () => {
  const store = new MemoryStorage(), server = simulatedServer(); let online = false;
  const request: WritingTransport = (...args) => online ? server.request(...args) : offline(...args);
  const a = create('A', store, request), b = create('A', store, request);
  await Promise.all([a.start(), b.start()]);
  a.recordOutcome('水', 'unaided', 100); b.recordOutcome('火', 'assisted', 101);
  await Promise.all([a.sync(), b.sync()]);
  assert.equal(store.length, 2);
  online = true;
  await a.sync(); await b.sync();
  assert.equal(server.receipts.size, 2);
  assert.deepEqual(a.progressRef.current, b.progressRef.current);
  assert.equal(store.length, 0);
});

test('a stale or malformed server snapshot cannot clear pending work or replace newer canonical progress', async () => {
  const store = new MemoryStorage(), source = score({}, '木', 'assisted', 100);
  const request: WritingTransport = async (_account, write) => !write ? { revision: 5, progress: source } : {
    revision: 4, progress: {}, acceptedOperationIds: write.attempts.map(a => a.operationId), legacyAccepted: false,
  };
  const client = create('A', store, request);
  await client.start(); client.recordOutcome('水', 'missed', 105); await client.sync();
  assert.equal(store.length, 1);
  assert.equal(client.getSnapshot().status, 'pending');
  assert.equal(client.progressRef.current.木.attempts, 1);
  assert.equal(client.progressRef.current.水.attempts, 1);
});
