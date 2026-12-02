import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,readdirSync} from 'node:fs';
import {mapStoredQuestions,type StoredQuestion} from '../lib/exam-questions';
import {createQuestionSnapshot,resolveAttemptQuestions} from '../lib/exam-question-snapshot';
import {scoreExamAttempt} from '../lib/exam-scoring';
import native from '../content/hsk134-native-presentation.json';
import {resolveExamMedia} from '../lib/exam-media';

test('all imported HSK 1, 3 and 4 formats retain answers and usable native choices',()=>{
 let count=0;
 for(const folder of readdirSync('content/exams')){
  let paper;try{paper=JSON.parse(readFileSync(`content/exams/${folder}/paper.json`,'utf8'))}catch{continue}
  const level=Number(paper.slug[4]);if(![1,3,4].includes(level))continue;
  const rows:StoredQuestion[]=paper.questions.map((q:{options:string[]})=>({...q,pinyin:null,englishTranslation:null,audioUrl:null,...Object.fromEntries('ABCDEF'.split('').map((l,i)=>[`option${l}`,q.options[i]??'']))}));
  const snapshot=createQuestionSnapshot(rows,paper.paperConfig);const original=JSON.stringify(snapshot);
  const questions=resolveAttemptQuestions(snapshot,[]);
  for(const q of questions){
   count++;const p=q.presentation!;const n=p.number;
   assert.equal(q.correctAnswer,paper.questions[n-1].correctAnswer.charCodeAt(0)-65,q.databaseId);
   assert.ok(p.body?.length||p.statement?.length||p.imageUrls?.length||p.optionImages?.length||q.options.some(x=>/[\u4e00-\u9fff0-9]/.test(x)),q.databaseId);
   const picture=(level===1&&(n>=6&&n<=15||n>=26&&n<=30))||(level===3&&n<=10);
   if(picture)assert.equal(p.optionImages?.length,q.options.length,q.databaseId);
   else if(q.options.length>2&&!(level===4&&n>=56&&n<=65)){
    assert.ok(q.options.every(x=>/[\u4e00-\u9fff0-9]/.test(x)),`${q.databaseId}: ${q.options}`);
   }
   if(level===4&&n>=56&&n<=65){assert.deepEqual(q.options,['ABC','ACB','BAC','BCA','CAB','CBA']);assert.match(p.body!.map(x=>x.text).join(''),/A[\s\S]+B[\s\S]+C/)}
   if(level===3&&n>=6&&n<=10||level===3&&n>=46&&n<=50)assert.equal(q.options.length,5,q.databaseId);
   for(const url of [...p.imageUrls??[],...p.optionImages??[]])assert.ok(resolveExamMedia(paper.slug,url.split('/').at(-1)!),url);
   if(level===1&&n>=21&&n<=25)assert.doesNotMatch(p.body!.map(x=>x.text).join(''),/例如|√|×|\d+[．.]/);
  }
  assert.equal(scoreExamAttempt(questions,Object.fromEntries(questions.map(q=>[q.id,q.correctAnswer]))).correctCount,questions.length);
  assert.equal(JSON.stringify(snapshot),original);
  const persisted=questions.map((q,i)=>({...rows[i],presentation:q.presentation,...Object.fromEntries('ABCDEF'.split('').map((l,j)=>[`option${l}`,q.options[j]??'']))}));
  assert.deepEqual(mapStoredQuestions(persisted),questions,'persisted presentations must be stable');
 }
 assert.equal(count,4990);
});
test('native active-exam dataset contains only unanswered presentation fields',()=>{
 for(const row of Object.values(native))for(const key of Object.keys(row))assert.ok(['sourceSignature','body','statement','options','optionRuby','optionImages','removeImages','images'].includes(key),key);
});
test('shared HSK 4 passages stay shared while each question keeps its own prompt',()=>{
 const crops=JSON.parse(readFileSync('docs/hsk134-audit/hsk4-question-crops.json','utf8')) as {questionId:string;purpose:string;source:string;crop:number[]}[];
 const groups=new Map<string,string>();
 for(const crop of crops.filter(x=>x.purpose==='shared-passage')){
  const row=(native as Record<string,{body?:{text:string}[];statement?:{text:string}[]}>)[crop.questionId];
  assert.ok(row?.body?.length&&row.statement?.length,crop.questionId);
  const body=row.body.map(x=>x.text).join('');const key=JSON.stringify([crop.source,crop.crop]);
  if(groups.has(key))assert.equal(body,groups.get(key),crop.questionId);else groups.set(key,body);
 }
});
test('duplicate answer labels retain the stored answer position',()=>{
 const paper=JSON.parse(readFileSync('content/exams/h10901/paper.json','utf8'));
 const row={...paper.questions[0],id:'edited-duplicate-labels',pinyin:null,englishTranslation:null,audioUrl:null,optionA:'相同',optionB:'相同',optionC:'其他',optionD:'',optionE:'',optionF:'',correctAnswer:'B'} as StoredQuestion;
 assert.equal(mapStoredQuestions([row])[0].correctAnswer,1);
});
test('editing source question text prevents the native overlay from replacing it',()=>{
 const paper=JSON.parse(readFileSync('content/exams/h10901/paper.json','utf8'));
 const source=paper.questions[30];
 const row={...source,questionText:'Edited question',pinyin:null,englishTranslation:null,audioUrl:null,...Object.fromEntries('ABCDEF'.split('').map((l,i)=>[`option${l}`,source.options[i]??'']))} as StoredQuestion;
 const q=mapStoredQuestions([row])[0];
 assert.deepEqual(q.options,source.options);
 assert.equal(q.presentation?.body,undefined);
});
test('listening statements and ordering lines reach the rendered question body',async()=>{
 const {createElement}=await import('react');const {renderToStaticMarkup}=await import('react-dom/server');
 const {QuestionBody}=await import('../components/exam/QuestionBody');
 for(const [code,number] of [['h31001',11],['h41330',1],['h41330',56]] as const){
  const paper=JSON.parse(readFileSync(`content/exams/${code}/paper.json`,'utf8'));const source=paper.questions[number-1];
  const row={...source,pinyin:null,englishTranslation:null,audioUrl:null,...Object.fromEntries('ABCDEF'.split('').map((l,i)=>[`option${l}`,source.options[i]??'']))} as StoredQuestion;
  const q=mapStoredQuestions([row])[0];assert.ok(q.presentation?.body?.length);
  const html=renderToStaticMarkup(createElement(QuestionBody,{presentation:q.presentation!}));
  const text=q.presentation!.body!.map(x=>x.text).join('');assert.ok(html.includes(text),q.databaseId);
  if(number===56)assert.match(text,/A[^\n]+\nB[^\n]+\nC/);
 }
});
