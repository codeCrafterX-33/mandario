import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseWritingProgressRequest, planCharacterWritingUpdate } from '../lib/character-lab-progress-store';
import { recordCharacterWritingOutcome, type CharacterWritingProgress } from '../lib/character-lab-progress';

const now = Date.UTC(2026, 11, 11);
const op = (operationId: string, time = now, outcome: 'unaided'|'missed'|'assisted' = 'unaided', characterId = '水') =>
  ({ operationId, characterId, outcome, practisedAt: time });
const legacy = recordCharacterWritingOutcome({}, '你', 'assisted', now - 1000);
const parse = (body: unknown) => parseWritingProgressRequest(body, now);
const empty = { progress: {}, baseline: {}, revision: 0 };

test('writing accepts only known glyphs and a bounded exact summary, never raw strokes or ungraded attempts', () => {
  const body = { accountId: 'learner', attempts: [op('one')], legacy };
  assert.deepEqual(parse(body), body);
  for (const bad of [
    { ...body, strokes: [] }, { ...body, legacy: null }, { ...body, accountId: '' },
    { ...body, attempts: Array(65).fill(op('x')) }, { ...body, attempts: [{ ...op('x'), points: [] }] },
    { ...body, attempts: [op('two', now + 300_001)] }, { ...body, attempts: [op('two', -1)] },
    { ...body, attempts: [op(' ', now)] }, { ...body, attempts: [op('x', now, 'missed', 'not-in-catalogue')] },
    { ...body, attempts: [{...op('two'), outcome:'ungraded'}] },
    { ...body, legacy: { '错字': legacy['你'] } }, { ...body, legacy: { 你: { ...legacy['你'], strokes: [] } } },
    { ...body, legacy: { 你: { ...legacy['你'], attempts: 0 } } },
    { ...body, legacy: { 你: { ...legacy['你'], unaidedStreak: 1 } } },
    { ...body, legacy: { 你: { ...legacy['你'], nextReviewAt: now + 31 * 86_400_000 } } },
    { ...body, legacy: JSON.parse('{"__proto__": {}}') },
  ]) assert.throws(() => parse(bad));
});

test('writing retries are idempotent and operation IDs cannot change identity', async () => {
  const a = op('a'), b = op('b', now + 1, 'assisted');
  const queued = { accountId: 'learner', attempts: [a, a, b] };
  const noHistory = async () => { throw Error('Unexpected history replay'); };
  const saved = await planCharacterWritingUpdate(empty, parse(queued), [], noHistory);
  assert.equal(saved.progress['水'].attempts, 2);
  assert.deepEqual(saved.newAttempts, [a, b]);
  assert.deepEqual(saved.acceptedOperationIds, ['a', 'b']);
  assert.equal(saved.revision, 1);
  const replay = await planCharacterWritingUpdate(saved, parse(queued), [a, b], noHistory);
  assert.deepEqual(replay.progress, saved.progress);
  assert.equal(replay.revision, 1);
  assert.deepEqual(replay.newAttempts, []);
  assert.throws(() => parse({ accountId: 'learner', attempts: [a, { ...a, outcome: 'missed' }] }));
  await assert.rejects(planCharacterWritingUpdate(saved, parse({ accountId:'learner', attempts:[{...a, outcome:'missed'}] }), [a], noHistory));
});

test('legacy import fills missing glyphs but never acknowledges an ambiguous DB-only overlap', async () => {
  const current = { ...empty, progress: recordCharacterWritingOutcome({}, '水', 'missed', now), revision: 7 };
  const incoming = {...legacy, ...recordCharacterWritingOutcome({}, '水', 'unaided', now + 1) };
  const same = async () => [];
  const body = parse({ accountId:'learner', attempts:[], legacy:incoming });
  const saved = await planCharacterWritingUpdate(current, body, [], same);
  assert.deepEqual(saved.progress, { ...current.progress, ...legacy });
  assert.deepEqual(saved.baseline, legacy);
  assert.equal(saved.revision, 8);
  assert.equal(saved.legacyAccepted, false);
  const replay = await planCharacterWritingUpdate(saved, body, [], same);
  assert.equal(replay.revision, 8);
  assert.equal(replay.legacyAccepted, false);
  const sameSnapshot = await planCharacterWritingUpdate(saved, parse({accountId:'learner',attempts:[],legacy}), [], same);
  assert.equal(sameSnapshot.legacyAccepted,true);
  assert.equal(sameSnapshot.revision,8);
});

test('late offline events and timestamp ties converge in practice-time/operation-ID order', async () => {
  const rows = [op('z', now, 'unaided'), op('a', now, 'missed'), op('c', now - 100, 'assisted')];
  const never = async () => { throw Error('Unexpected history replay'); };
  const first = await planCharacterWritingUpdate(empty, parse({accountId:'u', attempts:[rows[0]]}), [], never);
  let glyphs: string[] = [];
  const late = await planCharacterWritingUpdate(first, parse({accountId:'u', attempts:rows.slice(1)}), [], async ids => {
    glyphs = ids;
    return [rows[0]];  // previously committed history only
  });
  assert.deepEqual(glyphs, ['水']);
  const expected = [rows[2], rows[1], rows[0]].reduce((p, r) => recordCharacterWritingOutcome(p,r.characterId,r.outcome,r.practisedAt), {} as CharacterWritingProgress);
  assert.deepEqual(late.progress, expected);
  const together = await planCharacterWritingUpdate(empty, parse({accountId:'u', attempts:rows}), [], never);
  assert.deepEqual(together.progress, expected);
});

test('a distinct delayed event older than an imported baseline counts once without rewinding it', async () => {
  const snapshot = {progress:legacy, baseline:legacy, revision:1};
  const event = op('offline', now-10_000, 'missed', '你');
  const result = await planCharacterWritingUpdate(snapshot, parse({accountId:'learner', attempts:[event]}), [], async () => []);
  assert.deepEqual(result.progress['你'], { ...legacy['你'], attempts:legacy['你'].attempts+1 });
});

test('a still-open v1 tab can extend the baseline without overwriting intervening database results', async () => {
  const event = op('new-v2', now + 100, 'missed', '你');
  const body = (snapshot: CharacterWritingProgress, attempts: ReturnType<typeof op>[]) =>
    parse({accountId:'learner', legacy:snapshot, attempts});
  const first = await planCharacterWritingUpdate(empty, body(legacy,[event]), [], async () => []);
  assert.equal(first.legacyAccepted,true);
  const newer = recordCharacterWritingOutcome(legacy,'你','unaided',now);
  const second = await planCharacterWritingUpdate(first, body(newer,[]), [], async ids => {
    assert.deepEqual(ids,['你']); return [event];
  });
  assert.equal(second.legacyAccepted,true);
  assert.equal(second.revision,first.revision+1);
  assert.deepEqual(second.baseline,newer);
  assert.deepEqual(second.progress,recordCharacterWritingOutcome(newer,'你','missed',event.practisedAt));
  const ambiguous = {你:{...newer['你'], attempts:newer['你'].attempts+1, lastPractisedAt:now-1}};
  const still = await planCharacterWritingUpdate(second,body(ambiguous,[]),[],async()=>{throw Error('not replayable');});
  assert.equal(still.legacyAccepted,false);
  assert.deepEqual(still.progress,second.progress);
  assert.equal(still.revision,second.revision);
});
