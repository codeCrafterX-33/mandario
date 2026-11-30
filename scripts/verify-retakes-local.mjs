// Run with Node 22, --import tsx, and a disposable local DATABASE_URL.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const url = new URL(process.env.DATABASE_URL ?? '');
if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.startsWith('/mandario_retakes_')) throw Error('Disposable local database required');
const stubs = new Map([
  ['server-only', 'export {}'],
  ['@/lib/clerk-user-sync', 'export const syncCurrentClerkUser=async()=>globalThis.retakeUser;'],
  ['@clerk/nextjs/server', 'export const currentUser=async()=>({publicMetadata:{role:"learner"}}); export const auth=async()=>({userId:globalThis.retakeUser});'],
  ['next/navigation', 'export function redirect(url){throw new Error("REDIRECT:"+url)}'],
]);
registerHooks({ resolve(specifier, context, next) { const stub=stubs.get(specifier); return stub===undefined?next(specifier,context):{url:'data:text/javascript,'+encodeURIComponent(stub),shortCircuit:true}; } });
const load = p => import(pathToFileURL(process.cwd()+'/'+p).href);
const {prismadb:db} = await load('lib/prismadb.ts');
const {beginExam} = await load('app/exam/[slug]/start/actions.ts');
const id = 'retake-proof-'+Date.now();
globalThis.retakeUser=id;
try {
  await db.user.create({data:{id}});
  const category=await db.examCategory.create({data:{name:id,slug:id,description:'Disposable proof'}});
  const exam=await db.exam.create({data:{categoryId:category.id,title:id,slug:id,price:0,duration:10,questionCount:0,subjects:[]}});
  const begin=()=>assert.rejects(beginExam(id),new RegExp('REDIRECT:/exam/'+id+'/attempt'));
  await Promise.all([begin(),begin()]);
  let rows=await db.examAttempt.findMany({where:{examId:exam.id}});
  assert.equal(rows.length,1);assert.equal(rows[0].status,'IN_PROGRESS');
  const first=await db.examAttempt.update({where:{id:rows[0].id},data:{status:'SUBMITTED',score:80,submittedAt:new Date()}});
  await begin();
  rows=await db.examAttempt.findMany({where:{examId:exam.id},orderBy:{createdAt:'asc'}});
  assert.equal(rows.length,2);assert.notEqual(rows[0].id,rows[1].id);
  assert.deepEqual(await db.examAttempt.findUnique({where:{id:first.id}}),first);
  assert.equal(rows[1].status,'IN_PROGRESS');assert.deepEqual(rows[1].answers,{});
  assert.equal(rows[1].progressRevision,0);assert.equal(rows[1].expiresAt-rows[1].startedAt,600000);
  await db.exam.update({where:{id:exam.id},data:{price:10}});
  await assert.rejects(beginExam(id),/REDIRECT:\/profile\/access/);
  await db.examAccessGrant.create({data:{userId:id,examId:exam.id,grantedBy:'test'}});
  await begin();assert.equal(await db.examAttempt.count({where:{examId:exam.id}}),2);
  globalThis.retakeUser=null;
  await assert.rejects(beginExam(id),/REDIRECT:\/sign-in/);
  console.log('PASS actual beginExam action: concurrent starts share one active attempt; retake creates fresh timer/state; prior result unchanged; restricted denied without grant; individual grant resumes; anonymous redirected.');
} finally {await db.$disconnect();}
