import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import test from 'node:test';
import esmock from 'esmock';
import { courseTracks } from '../lib/chinese-course';
import { buildPublishedCourseCatalog } from '../lib/published-course-catalog';

const base = courseTracks['elementary-1'].lessons[0];
const extra = {...base, slug:'published-route-fixture', number:100};
const draft = {...base, slug:'draft-route-fixture', number:101};
const toRow = (l:typeof extra, marker:string|null) => ({
  slug:l.slug, lessonNumber:l.number, trackId:l.trackId!, unitNumber:l.unitNumber, content:l, publishedRevisionId:marker,
});

test('signed-in visits, stamps and offline merges use published lessons, and retry unreadable publications', async () => {
  const catalog = buildPublishedCourseCatalog([toRow(extra,'published'),toRow(draft,null)]);
  const readScopes:string[][] = [], writes:unknown[][] = [];
  let failReads = false;
  const route = await esmock.strict(resolve('app/api/learn/progress/route.ts'),{
    [resolve('lib/env-flags.ts')]:{isClerkConfigured:()=>true,isDatabaseConfigured:()=>true},
    [resolve('lib/clerk-user-sync.ts')]:{syncCurrentClerkUser:async ()=>'learner-id'},
    [resolve('lib/prismadb.ts')]:{prismadb:{}},
    [resolve('lib/published-course-reader.ts')]:{getPublishedLessonsBySlug:async (slugs:string[])=>{
      readScopes.push(slugs); if (failReads) throw new Error('publication query unavailable'); return catalog;
    }},
    [resolve('lib/course-progress-write.ts')]:{mergeCourseStepsAtomic:async (_db:unknown, ...args:unknown[]) => {writes.push(args);return args[2];}},
  });
  const post = (body:unknown) => route.POST(new Request('https://test.invalid/api/learn/progress',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
  const stamp = extra.steps[0].id;
  assert.equal((await post({type:'visit',lessonSlug:extra.slug})).status, 200);
  assert.equal((await post({type:'step',lessonSlug:extra.slug,stepId:stamp})).status, 200);
  assert.equal((await post({type:'visit',lessonSlug:draft.slug})).status, 404);
  assert.equal((await post({type:'step',lessonSlug:extra.slug,stepId:'unknown'})).status, 404);
  assert.equal((await post({type:'merge',progress:{[extra.slug]:[stamp,'unknown'],[draft.slug]:[stamp]}})).status, 200);
  assert.deepEqual(readScopes.at(-1),[extra.slug,draft.slug]);
  assert.deepEqual(writes,[
    ['learner-id',extra.slug,[],true],['learner-id',extra.slug,[stamp],true],['learner-id',extra.slug,[stamp]],
  ]);
  failReads = true;
  assert.equal((await post({type:'merge',progress:{[extra.slug]:[stamp]}})).status, 503);
  assert.equal(writes.length,3);
});
