// Production handlers with test identity, against a disposable localhost database only.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
globalThis.React = React;
const local = new URL(process.env.DATABASE_URL ?? '');
if (!['127.0.0.1', 'localhost'].includes(local.hostname) || !local.pathname.startsWith('/mandario_hsk_paper_')) throw Error('Disposable local mandario_hsk_paper_* database required');
const stubs = new Map([
 ['server-only', 'export {}'],
 ['@clerk/nextjs/server', 'export const auth=async()=>({userId:globalThis.paperIdentity?.id}); export const currentUser=async()=>globalThis.paperIdentity;'],
 ['next/navigation', 'export function redirect(url){throw Error("REDIRECT:"+url)} export function notFound(){throw Error("NOT_FOUND")} export const useRouter=()=>({push(){},refresh(){}});'],
]);
registerHooks({ resolve(specifier, context, next) { const stub=stubs.get(specifier); return stub===undefined ? next(specifier,context) : {url:'data:text/javascript,'+encodeURIComponent(stub),shortCircuit:true}; } });
const load = p => import(pathToFileURL(process.cwd()+'/'+p).href);
const { prismadb:db } = await load('lib/prismadb.ts');
const { beginExam } = await load('app/exam/[slug]/start/actions.ts');
const { saveAttemptProgress, submitAttempt } = await load('app/exam/[slug]/attempt/actions.ts');
const { default:AttemptPage } = await load('app/exam/[slug]/attempt/page.tsx');
const { default:ResultsPage } = await load('app/results/[attemptId]/page.tsx');
const { resolveAttemptQuestions } = await load('lib/exam-question-snapshot.ts');
const { parsePaperConfig, paperDuration } = await load('lib/hsk-paper.ts');
const { GET:media } = await load('app/api/exam-media/[slug]/[file]/route.ts');
const slug='hsk-2-h20901', userId='h20901-handler-proof';
const identity={id:userId,publicMetadata:{role:'learner'},emailAddresses:[],firstName:null,lastName:null,imageUrl:null};
const request=(file,headers={},paperSlug=slug)=>media(new Request('http://localhost/api/exam-media/'+paperSlug+'/'+file,{headers}),{params:Promise.resolve({slug:paperSlug,file})});
try {
 const exam=await db.exam.findUniqueOrThrow({where:{slug}}), paper=parsePaperConfig(exam.paperConfig);
 assert.ok(paper);
 globalThis.paperIdentity=null;
 assert.equal((await request('q1.webp')).status,401);
 globalThis.paperIdentity=identity;
 assert.equal((await request('q1.webp')).status,403); // no attempt
 assert.equal((await request('answers.pdf')).status,404);
 assert.equal((await request('q1.webp',{},'hsk-2-unknown')).status,404);
 const begin=async()=>assert.equal(await beginExam(slug),`/exam/${slug}/attempt`);
 await Promise.all([begin(),begin()]);
 assert.equal(await db.examAttempt.count({where:{examId:exam.id,userId}}),1);
 let row=await db.examAttempt.findFirstOrThrow({where:{examId:exam.id,userId}});
 const id=row.id;
 assert.equal(row.durationSeconds,3060);
 const view=await AttemptPage({params:Promise.resolve({slug})});
 assert.equal(view.props.questions.length,60);
 assert.ok(view.props.questions.every(q=>!('correctAnswer' in q)&&!('explanation' in q)));
 assert.equal(JSON.stringify(view.props).includes('Official H20901 answer key'),false);
 const questions=resolveAttemptQuestions(row.questionSnapshot,[]);
 const answers=Object.fromEntries(questions.map(q=>[q.id,q.correctAnswer]));
 let revision=0;
 const input=selectedAnswers=>({id,selectedAnswers,currentQuestionIndex:10,reviewQuestionIds:[11],progressRevision:++revision});
 assert.equal((await saveAttemptProgress(input(answers))).accepted,true);
 row=await db.examAttempt.findUniqueOrThrow({where:{id}});
 assert.equal(Object.keys(row.answers).length,35); assert.equal(row.answers['11'],5);
 assert.equal((await saveAttemptProgress({id,selectedAnswers:{1:0},currentQuestionIndex:0,reviewQuestionIds:[],progressRevision:1})).accepted,false);
 await assert.rejects(submitAttempt(input(answers)),/listening and transfer/);
 await assert.rejects(ResultsPage({params:Promise.resolve({attemptId:id}),searchParams:Promise.resolve({})}),/REDIRECT:.*\/attempt/);
 assert.equal((await request('q1.webp')).status,200);
 assert.equal((await request('r36-0.webp')).status,403);
 const audio=await request('listening.mp3',{Range:'bytes=0-127'});
 assert.equal(audio.status,206);assert.equal((await audio.arrayBuffer()).byteLength,128);
 assert.equal((await request('listening.mp3',{Range:'bytes=999999999-'})).status,416);
 assert.equal((await request('listening.mp3',{Range:'bytes=0-1,5-9'})).status,416);
 globalThis.paperIdentity={...identity,id:'h20901-other-user'};
 await assert.rejects(saveAttemptProgress(input(answers)),/not found/);
 assert.equal((await request('q1.webp')).status,403);
 await assert.rejects(ResultsPage({params:Promise.resolve({attemptId:id}),searchParams:Promise.resolve({})}),/NOT_FOUND/);
 globalThis.paperIdentity=identity;
 const readingStart=new Date(Date.now()-(paper.listeningSeconds+paper.transferSeconds+1)*1000);
 await db.examAttempt.update({where:{id},data:{startedAt:readingStart,expiresAt:new Date(readingStart.getTime()+paperDuration(paper)*1000)}});
 assert.equal((await request('r36-5.webp')).status,200);
 assert.equal((await saveAttemptProgress(input({...answers,1:answers[1]===0?1:0}))).accepted,true);
 row=await db.examAttempt.findUniqueOrThrow({where:{id}});
 assert.equal(row.answers['1'],answers[1]);assert.equal(Object.keys(row.answers).length,60);
 assert.equal((await submitAttempt(input(answers))).accepted,true);
 row=await db.examAttempt.findUniqueOrThrow({where:{id}});
 assert.equal(row.status,'SUBMITTED');assert.equal(Number(row.score),100);assert.equal(row.correctCount,60);
 assert.equal((await submitAttempt(input({}))).accepted,false);
 const results=renderToStaticMarkup(await ResultsPage({params:Promise.resolve({attemptId:id}),searchParams:Promise.resolve({question:'48'})}));
 assert.ok(results.includes('HSK 2 · H20901 Full Paper'));
 assert.ok(results.includes('Official H20901 answer key'));
 assert.ok(results.includes('100'));assert.ok(results.includes('<ruby'));
 const finished=JSON.stringify(row);
 await begin();
 assert.equal(await db.examAttempt.count({where:{examId:exam.id,userId}}),2);
 assert.equal(JSON.stringify(await db.examAttempt.findUniqueOrThrow({where:{id}})),finished);
 console.log('PASS production start/save/submit/results/media handlers: concurrent start, private attempt payload, six-option F save, stale revision, early-submit lock, anonymous/other-user access, reading lock, MP3 byte ranges, 60/60 score, results rendering with pinyin, retake preserves prior result. Test identity and disposable local database only.');
} finally { await db.$disconnect(); }
