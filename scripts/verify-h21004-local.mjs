import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
const stubs = new Map([
 ['server-only','export {}'],
 ['@clerk/nextjs/server','export const auth = async () => ({userId:globalThis.identity?.id}); export const currentUser=async()=>globalThis.identity;'],
]);
registerHooks({ resolve(specifier, context, next) { const stub=stubs.get(specifier); return stub===undefined?next(specifier,context):{url:'data:text/javascript,'+encodeURIComponent(stub),shortCircuit:true}; }});
const testUrl = new URL(process.env.DATABASE_URL ?? '');
if (!['127.0.0.1','localhost'].includes(testUrl.hostname) || !testUrl.pathname.startsWith('/mandario_h21004_')) throw new Error('This verification runs only against a disposable local mandario_h21004_* database.');
const load=p=>import(pathToFileURL(process.cwd()+'/'+p).href);
const {prismadb:db}=await load('lib/prismadb.ts');
const {createQuestionSnapshot,resolveAttemptQuestions}=await load('lib/exam-question-snapshot.ts');
const {storedQuestionSelect}=await load('lib/exam-questions.ts');
const {parsePaperConfig,paperDuration}=await load('lib/hsk-paper.ts');
const {saveAttemptProgress,submitAttempt}=await load('app/exam/[slug]/attempt/actions.ts');
const {GET:media}=await load('app/api/exam-media/[slug]/[file]/route.ts');
const exam=await db.exam.findUniqueOrThrow({where:{slug:'hsk-2-h21004'},include:{questions:{select:storedQuestionSelect}}});
const paper=parsePaperConfig(exam.paperConfig);
const questions=resolveAttemptQuestions(createQuestionSnapshot(exam.questions,paper),[]);
const answers=Object.fromEntries(questions.map(q=>[q.id,q.correctAnswer]));
const mediaReq=(file,headers={})=>media(new Request('http://localhost/api/exam-media/hsk-2-h21004/'+file,{headers}),{params:Promise.resolve({slug:'hsk-2-h21004',file})});
try {
 await db.user.create({data:{id:'h21004-proof'}});
 globalThis.identity={id:'h21004-proof',publicMetadata:{role:'learner'}};
 const startedAt=new Date(); const expiresAt=new Date(startedAt.getTime()+paperDuration(paper)*1000);
 const attempt=await db.examAttempt.create({data:{userId:globalThis.identity.id,examId:exam.id,answers:{},questionSnapshot:createQuestionSnapshot(exam.questions,paper),durationSeconds:paperDuration(paper),startedAt,expiresAt,score:0,correctCount:0,incorrectCount:0}});
 let row=attempt;
 const input=(selectedAnswers)=>({id:attempt.id,currentQuestionIndex:13,reviewQuestionIds:[],selectedAnswers,baseRevision:row.progressRevision,expiresAt:row.expiresAt.toISOString()});
 assert.equal((await saveAttemptProgress(input(answers))).accepted,true);
 row=await db.examAttempt.findUniqueOrThrow({where:{id:attempt.id}});
 assert.equal(Object.keys(row.answers).length,60); assert.equal(row.answers['14'],5); // F persists
 assert.equal((await submitAttempt({...input(answers),baseRevision:0})).accepted,false);
 assert.equal((await mediaReq('q36.webp')).status,200);
 assert.equal((await mediaReq('q1.webp')).status,200);
 const ranged=await mediaReq('listening.mp3',{Range:'bytes=0-127'});assert.equal(ranged.status,206);assert.equal((await ranged.arrayBuffer()).byteLength,128);
 assert.equal((await mediaReq('answers.pdf')).status,404);
 globalThis.identity=null;assert.equal((await mediaReq('q1.webp')).status,401);globalThis.identity={id:'h21004-proof',publicMetadata:{role:'learner'}};
 const readingStart=new Date(Date.now()-(paper.listeningSeconds+paper.transferSeconds+1)*1000);
 row=await db.examAttempt.update({where:{id:attempt.id},data:{startedAt:readingStart,expiresAt:new Date(readingStart.getTime()+paperDuration(paper)*1000)}});
 const altered={...answers,1:answers[1]===0?1:0};
 assert.equal((await saveAttemptProgress(input(altered))).accepted,true);
 row=await db.examAttempt.findUniqueOrThrow({where:{id:attempt.id}});assert.equal(row.answers['1'],answers[1]);assert.equal(Object.keys(row.answers).length,60);
 assert.equal((await mediaReq('q36.webp')).status,200);
 assert.equal((await submitAttempt(input(answers))).accepted,true);
 row=await db.examAttempt.findUniqueOrThrow({where:{id:attempt.id}});assert.equal(row.status,'SUBMITTED');assert.equal(Number(row.score),100);assert.equal(row.correctCount,60);
 assert.equal((await submitAttempt(input({}))).accepted,false);
 console.log('PASS actual PostgreSQL production actions: 60 answers/100%, F choice, listening/reading locks, stale-submit rejection, duplicate submission, protected image and MP3 range, anonymous 401, no answer-PDF endpoint.');
} finally {await db.examAttempt.deleteMany({where:{userId:'h21004-proof'}});await db.user.deleteMany({where:{id:'h21004-proof'}});await db.$disconnect();}
