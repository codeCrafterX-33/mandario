import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {HSK2_PAPER_CODES} from '../lib/hsk2-paper-codes';
import {mapStoredQuestions, type StoredQuestion} from '../lib/exam-questions';
import {createQuestionSnapshot,resolveAttemptQuestions} from '../lib/exam-question-snapshot';
import {scoreExamAttempt} from '../lib/exam-scoring';
import native from '../content/hsk2-native-presentation.json';
import {mediaIsPublished} from './exam-media-availability';
import {resolveExamMedia} from '../lib/exam-media';

function load(code:string){
 const paper=JSON.parse(readFileSync(`content/exams/${code.toLowerCase()}/paper.json`,'utf8'));
 const rows:StoredQuestion[]=paper.questions.map((q:{options:string[]})=>({...q,pinyin:null,englishTranslation:null,audioUrl:null,...Object.fromEntries('ABCDEF'.split('').map((l,i)=>[`option${l}`,q.options[i]??'']))}));
 return {paper,rows};
}
test('every HSK2 paper follows H20901 text and picture-choice presentation',()=>{
 for(const code of HSK2_PAPER_CODES){
  const {paper,rows}=load(code);const snapshot=createQuestionSnapshot(rows,paper.paperConfig);const before=JSON.stringify(snapshot);
  const questions=resolveAttemptQuestions(snapshot,[]);
  for(const q of questions){
   assert.equal(q.correctAnswer,paper.questions[q.id-1].correctAnswer.charCodeAt(0)-65,q.databaseId);
   if((q.id>=11&&q.id<=20)||(q.id>=36&&q.id<=40)){
    assert.equal(q.presentation?.optionImages?.length,q.options.length,q.databaseId);
    assert.equal(q.presentation?.imageUrls,undefined,q.databaseId);
    for(const url of q.presentation!.optionImages!){
     const asset=resolveExamMedia(paper.slug,url.split('/').at(-1)!);assert.ok(asset,url);
     assert.ok(mediaIsPublished(url,asset.filename),url);
    }
   }
   if(q.id>=41){
    assert.ok(q.presentation?.body?.length,q.databaseId);
    assert.equal(q.presentation?.imageUrls,undefined,q.databaseId);
    assert.equal(q.presentation?.imageUrl,undefined,q.databaseId);
    if(q.options.length>2){assert.ok(q.options.every(s=>/[\u4e00-\u9fff]/.test(s)),q.databaseId)}
   }
  }
  assert.equal(scoreExamAttempt(questions,Object.fromEntries(questions.map(q=>[q.id,q.correctAnswer]))).correctCount,60);
  assert.equal(JSON.stringify(snapshot),before);
 }
});
test('H21006 has the actual unanswered passage and selectable words',()=>{
 const questions=mapStoredQuestions(load('H21006').rows);
 const q=questions[40];
 assert.deepEqual(q.options,['大家','知道','手机','旁边','贵','离']);
 assert.equal(q.presentation?.body?.map(s=>s.text).join(''),'孩子做错了事情，你要让他（）错在哪儿了。');
 assert.ok(q.presentation?.optionRuby?.every(line=>line.some(s=>s.pinyin)));
 assert.ok(questions[46].presentation?.statement?.length);
});
test('active presentation data contains no answer explanations or listening transcripts',()=>{
 for(const row of Object.values(native))for(const key of Object.keys(row)){
  assert.ok(['sourceSignature','body','statement','options','optionRuby','optionImages','removeImages'].includes(key),key);
 }
});
