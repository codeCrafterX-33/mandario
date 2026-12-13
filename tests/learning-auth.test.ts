import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import esmock from 'esmock';
import { NextRequest } from 'next/server';

const root=process.cwd();
async function progressRoute(userId:string|null,configured=true){
 const calls:{operation:string;args:unknown}[]=[];
 const capture=(operation:string,result:unknown)=>async(args:unknown)=>{calls.push({operation,args});return result;};
 const route=await esmock.strict(path.join(root,'app/api/learn/progress/route.ts'),{
  [path.join(root,'lib/course-progress-write.ts')]:{mergeCourseStepsAtomic:async(_db:unknown,userId:string,lessonSlug:string,steps:string[])=>{calls.push({operation:'progress.write',args:{create:{userId},where:{userId_lessonSlug:{userId,lessonSlug}}}});return steps;}},
  [path.join(root,'lib/clerk-user-sync.ts')]:{syncCurrentClerkUser:async()=>{calls.push({operation:'auth',args:null});return userId;}},
  [path.join(root,'lib/env-flags.ts')]:{isClerkConfigured:()=>configured,isDatabaseConfigured:()=>configured},
  [path.join(root,'lib/published-course-reader.ts')]:{getPublishedLessonsBySlug:async(slugs:string[])=>{
   calls.push({operation:'catalog',args:slugs});
   return {findLesson:(slug:string)=>slugs.includes(slug)&&slug==='hello'?{slug,steps:[{id:'practice'}]}:undefined};
  }},
  [path.join(root,'lib/prismadb.ts')]:{prismadb:{
   courseLessonProgress:{findMany:capture('progress.read',[]),findUnique:capture('progress.find',null),upsert:capture('progress.write',{})},
   savedCourseWord:{findMany:capture('words.read',[]),upsert:capture('words.write',{}),deleteMany:capture('words.delete',{})},
  }},
 });return {route,calls};
}

test('anonymous progress reads and every write action are rejected before database access',async()=>{
 const {route,calls}=await progressRoute(null);
 assert.equal((await route.GET()).status,401);
 for(const body of [{type:'visit',lessonSlug:'hello'},{type:'step',lessonSlug:'hello',stepId:'practice'},{type:'merge',progress:{hello:['practice']}},{type:'word',action:'save',word:{hanzi:'你好'}},{type:'word',action:'remove',word:{hanzi:'你好'}}]){
  const response=await route.POST(new Request('http://localhost/api/learn/progress',{method:'POST',body:JSON.stringify(body)}));assert.equal(response.status,401);
 }
 assert.ok(calls.every(c=>c.operation==='auth'));
});

test('progress is unavailable without auth/database configuration and makes no calls',async()=>{
 const {route,calls}=await progressRoute(null,false);
 assert.equal((await route.GET()).status,503);assert.equal((await route.POST(new Request('http://localhost',{method:'POST'}))).status,503);assert.deepEqual(calls,[]);
});

test('signed-in sync reads and writes only the authenticated account',async()=>{
 const {route,calls}=await progressRoute('learner');
 assert.equal((await route.GET()).status,200);
 const response=await route.POST(new Request('http://localhost/api/learn/progress',{method:'POST',body:JSON.stringify({type:'step',lessonSlug:'hello',stepId:'practice',userId:'someone-else'})}));assert.equal(response.status,200);
 for(const c of calls.filter(c=>c.operation.endsWith('.read')))assert.equal((c.args as {where: {userId: string}}).where.userId,'learner');
 const write=calls.find(c=>c.operation==='progress.write');assert.ok(write);assert.equal((write.args as {create: {userId: string}}).create.userId,'learner');assert.equal((write.args as {where: {userId_lessonSlug: {userId: string}}}).where.userId_lessonSlug.userId,'learner');
});

test('Learn pages require login while public exam listings retain the local fallback',async()=>{
 const middleware=await esmock.strict(path.join(root,'middleware.ts'),{[path.join(root,'lib/env-flags.ts')]:{isClerkConfigured:()=>false}});
 for(const slug of ['your-first-hello','hsk1-first-connections','hsk2-hobbies-together']){
  const response=middleware.default(new NextRequest(`http://localhost/learn/${slug}`),{});assert.equal(response.status,307);const target=new URL(response.headers.get('location')!);assert.equal(target.pathname,'/sign-in');assert.equal(target.searchParams.get('redirect_url'),`/learn/${slug}`);
 }
 assert.equal(middleware.default(new NextRequest('http://localhost/learn?track=hsk-2'),{}).status,307);
 assert.equal(middleware.default(new NextRequest('http://localhost/hsk-exams'),{}).headers.get('x-middleware-next'),'1');
 assert.equal(middleware.default(new NextRequest('http://localhost/api/learn/progress',{method:'POST'}),{}).status,503);
});

test('the Learn layout rejects anonymous access even without middleware and preserves signed-in children',async()=>{
 for(const [configured,userId] of [[false,null],[true,null],[true,'learner']] as const){
  let authCalls=0;
  const layout=await esmock.strict(path.join(root,'app/learn/layout.tsx'),{
   'next/navigation':{redirect:(url:string)=>{throw Error(url);}},
   '@clerk/nextjs/server':{auth:async()=>{authCalls++;return {userId};}},
   [path.join(root,'lib/env-flags.ts')]:{isClerkConfigured:()=>configured},
  });
  const children={lesson:'private lesson content'};
  if(userId)assert.equal(await layout.default({children}),children);
  else await assert.rejects(layout.default({children}),/\/sign-in\?redirect_url=%2Flearn/);
  assert.equal(authCalls,configured?1:0);
 }
});


test('lesson visits save only the signed-in learner bookmark and reject unknown lessons', async () => {
 const {route,calls}=await progressRoute('learner-a');
 const post=(body:unknown)=>route.POST(new Request('http://localhost/api/learn/progress',{method:'POST',body:JSON.stringify(body)}));
 assert.equal((await post({type:'visit',lessonSlug:'hello',userId:'other'})).status,200);
 const writes=calls.filter(c=>c.operation==='progress.write');
 assert.equal(writes.length,1);
 assert.deepEqual(writes[0].args,{create:{userId:'learner-a'},where:{userId_lessonSlug:{userId:'learner-a',lessonSlug:'hello'}}});
 assert.equal((await post({type:'visit',lessonSlug:'unknown'})).status,404);
 assert.equal(calls.filter(c=>c.operation==='progress.write').length,1);
});
