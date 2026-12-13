import assert from 'node:assert/strict';
import test from 'node:test';
import { VocabularyAnswerQueue, type VocabularyAnswer } from '../lib/vocabulary-answer-queue';
import { recordVocabularyAnswer } from '../lib/vocabulary-answer-store';

function storage() {
  const m = new Map<string,string>();
  return { get length() {return m.size}, key:(i:number)=>Array.from(m.keys())[i]??null, getItem:(k:string)=>m.get(k)??null,
    setItem:(k:string,v:string)=>{m.set(k,v)}, removeItem:(k:string)=>{m.delete(k)} };
}
test('unconfirmed answers survive reload, require receipt for that operation, and cannot cross accounts',async()=>{
  const local=storage();
  const first=new VocabularyAnswerQueue('first',()=>local);
  const op=first.enqueue('tea',true);
  await assert.rejects(first.flush(async()=>{throw Error('response lost')}),/response lost/);
  const next=new VocabularyAnswerQueue('first',()=>local), other=new VocabularyAnswerQueue('other',()=>local);
  assert.deepEqual(next.pending().map(a=>a.operationId),[op.operationId]);
  assert.deepEqual(other.pending(),[]);
  await assert.rejects(next.flush(async()=>({operationId:'not the receipt',masteryLevel:2})));
  const seen:string[]=[];
  await next.flush(async a=>{seen.push(a.operationId);return {operationId:a.operationId,masteryLevel:2}});
  assert.deepEqual(seen,[op.operationId]); assert.deepEqual(next.pending(),[]);
});
test('an answer is not accepted into a non-durable queue',()=>{
  const queue=new VocabularyAnswerQueue('first',()=>{throw Error('no storage')});
  assert.throws(()=>queue.enqueue('tea',true));
});
test('a committed answer is counted once and ID reuse cannot change its meaning',async()=>{
  const receipts=new Map<string,VocabularyAnswer>(), counts=new Map<string,number>();
  const db={$transaction:async (fn:(tx:unknown)=>unknown)=>fn({
    vocabularyReviewReceipt:{createMany:async({data}:{data:VocabularyAnswer & {userId:string}})=>{
      const k=data.userId+':'+data.operationId; if(receipts.has(k)) return {count:0}; receipts.set(k,data); return {count:1};
    },findUniqueOrThrow:async({where}:{where:{userId_operationId:{userId:string;operationId:string}}})=>{
      const {userId,operationId}=where.userId_operationId; return receipts.get(userId+':'+operationId);
    }},
    $queryRaw:async(_s:unknown,_id:string,u:string,word:string)=>{
      const k=u+':'+word;counts.set(k,(counts.get(k)??0)+1);return [{masteryLevel:counts.get(k)}];
    },
    vocabularyProgress:{findUniqueOrThrow:async({where}:{where:{userId_vocabularyId:{userId:string;vocabularyId:string}}})=>{
      const {userId,vocabularyId}=where.userId_vocabularyId; return {masteryLevel:counts.get(userId+':'+vocabularyId)};
    }}
  })};
  const op={operationId:crypto.randomUUID(),vocabularyId:'tea',correct:true};
  assert.equal((await recordVocabularyAnswer(db as never,'first',op)).masteryLevel,1);
  assert.equal((await recordVocabularyAnswer(db as never,'first',op)).masteryLevel,1);
  await assert.rejects(recordVocabularyAnswer(db as never,'first',{...op,correct:false}));
  assert.equal((await recordVocabularyAnswer(db as never,'second',op)).masteryLevel,1);
});

test('an answer added while a just-completed drain is settling is sent without waiting for a focus event',async()=>{
  const local=storage();
  const q=new VocabularyAnswerQueue('first',()=>local);
  const seen:string[]=[];
  const send=async (a:VocabularyAnswer)=>{seen.push(a.operationId);return {operationId:a.operationId,masteryLevel:1}};
  const first=q.flush(send);
  const op=q.enqueue('tea',true);
  await Promise.all([first,q.flush(send)]);
  assert.deepEqual(seen,[op.operationId]);
});
