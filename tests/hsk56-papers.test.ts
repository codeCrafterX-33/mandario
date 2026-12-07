import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { HSK56_PAPER_CODES, hsk56PaperSlug } from '../lib/hsk56-paper-codes';
import { parsePaperConfig, parseQuestionPresentation } from '../lib/hsk-paper';
import { resolveExamMedia } from '../lib/exam-media';
const sources=JSON.parse(readFileSync('docs/hsk56-audit/source-map.json','utf8')) as {code:string;answers:string}[];
test('advanced papers preserve independently audited source answers and native question formats',()=>{
 assert.ok(HSK56_PAPER_CODES.some(c=>c.startsWith('H5')));assert.ok(HSK56_PAPER_CODES.some(c=>c.startsWith('H6')));
 assert.equal(sources.length,HSK56_PAPER_CODES.length);
 for(const code of HSK56_PAPER_CODES){
  const p=JSON.parse(readFileSync(`content/exams/${code.toLowerCase()}/paper.json`,'utf8'));const level=Number(code[1]);const count=level===5?90:100;const split=level===5?45:50;
  assert.equal(p.questions.length,count);assert.equal(p.slug,hsk56PaperSlug(code));assert.equal(p.questions.map((q: { correctAnswer: string })=>q.correctAnswer).join(''),sources.find(s=>s.code===code)?.answers);
  const timing=parsePaperConfig(p.paperConfig);assert.ok(timing);assert.equal(timing.writingSeconds,undefined);assert.ok(p.title.endsWith('Listening and Reading Practice'));assert.ok(resolveExamMedia(p.slug,'listening.mp3'));assert.equal(resolveExamMedia(p.slug,'answers.pdf'),null);
  for(const [i,q] of p.questions.entries()){
   const presentation=parseQuestionPresentation(q.presentation);assert.ok(presentation);assert.equal(presentation.number,i+1);assert.equal(q.section,i<split?'LISTENING':'READING');assert.equal(q.options.length,level===6&&i>=70&&i<80?5:4);assert.ok(q.options[q.correctAnswer.charCodeAt(0)-65]);assert.ok(q.options.every((o:string)=>o.trim()&&!/H[56]\d{4}|Choice [A-F] on/.test(o)));assert.equal(presentation.imageUrls,undefined);
   if(i>=split&&!(level===6&&i<60))assert.ok(presentation.body?.some((s)=>s.text.trim()));
  }
 }
});
