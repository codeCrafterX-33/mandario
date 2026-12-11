import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';
import { RequestValidationError } from '../lib/request-safety';

const base = 'http://localhost/api/learn/characters/progress';
const post = (payload: string|ReadableStream, headers?: Record<string,string>) =>
  new Request(base, { method: 'POST', body:payload, duplex:'half', headers } as RequestInit);
const root = process.cwd();
async function harness() {
  const status = { account:'learner' as string|null, active:true, configured:true, authCalls:0, reads:0, writes:0, fail:false };
  const db = {};
  const route = await esmock.strict(path.join(root, 'app/api/learn/characters/progress/route.ts'), {
    [path.join(root,'lib/clerk-user-sync.ts')]: { syncCurrentClerkUser: async () => { status.authCalls++; return status.account; } },
    [path.join(root,'lib/course-membership.ts')]: { canAccessLearningLibrary: async () => status.active },
    [path.join(root,'lib/env-flags.ts')]: { isDatabaseConfigured: () => status.configured, isClerkConfigured: () => true },
    [path.join(root,'lib/prismadb.ts')]: { prismadb: db },
    [path.join(root,'lib/character-lab-progress-store.ts')]: {
      readCharacterWritingProgress: async (_db: unknown,id:string) => {
        assert.equal(id,'learner'); status.reads++;
        if(status.fail) throw Error('sensitive database details');
        return {progress:{},revision:0};
      },
      saveCharacterWritingProgress: async (_db:unknown,id:string,body:{accountId:string}) => {
        assert.equal(id,'learner'); status.writes++;
        if (body.accountId !== id) throw new RequestValidationError('The signed-in account changed.',403);
        return {progress:{},revision:0,acceptedOperationIds:[],legacyAccepted:false};
      },
    },
  });
  return {route,status};
}

test('writing API uses active authenticated account, checks expected account, and never caches read/error responses', async () => {
  const {route,status} = await harness();
  const get = (query='') => route.GET(new Request(base+query));
  const read = await get('?accountId=learner&userId=other');
  assert.equal(read.status, 200); assert.equal(read.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await read.json(), {progress:{},revision:0});
  assert.equal((await get('?accountId=other')).status,403);
  assert.equal((await route.POST(post('{"accountId":"other","attempts":[]}'))).status,403);
  const valid=await route.POST(post('{"accountId":"learner","attempts":[]}'));
  assert.equal(valid.status,200); assert.equal(valid.headers.get('cache-control'),'private, no-store');
  assert.deepEqual(await valid.json(),{progress:{},revision:0,acceptedOperationIds:[],legacyAccepted:false});
  status.fail = true;
  const unavailable = await get();
  assert.equal(unavailable.status,503); assert.equal(unavailable.headers.get('cache-control'),'private, no-store');
  assert.doesNotMatch(await unavailable.text(), /sensitive/);
  status.active = false;
  assert.equal((await get()).status,403); assert.equal((await route.POST(post('{}'))).status,403);
  status.account = null;
  assert.equal((await get()).status,401); assert.equal((await route.POST(post('{}'))).status,401);
  status.configured = false;
  assert.equal((await get()).status,503);
  assert.equal(status.reads,2); assert.equal(status.writes,2);
});

test('writing API rejects cross-site mutation, invalid JSON, and unbounded streams before progress storage', async () => {
  const {route,status} = await harness();
  assert.equal((await route.POST(post('{}',{'origin':'https://other.test'}))).status,403);
  assert.equal((await route.POST(post('{}',{'sec-fetch-site':'cross-site'}))).status,403);
  assert.equal(status.authCalls,0);
  let cancelled=false;
  const body = new ReadableStream({pull(c){c.enqueue(new Uint8Array(33_000));}, cancel(){cancelled=true;}});
  assert.equal((await route.POST(post(body))).status,413); assert.equal(cancelled,true);
  assert.equal((await route.POST(post('{'))).status,400);
  assert.equal(status.writes,0);
});
