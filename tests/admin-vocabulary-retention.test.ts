import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteUnreviewedVocabulary } from '../lib/admin-vocabulary-retention';

test('deleting vocabulary is restricted to standalone, unused rows, including concurrent first use',async()=>{
 let filter:unknown;
 const db={vocabularyItem:{deleteMany:async(q:unknown)=>{filter=q;return {count:0}}}};
 assert.equal(await deleteUnreviewedVocabulary(db as never,'tea'),false);
 assert.deepEqual(filter,{where:{id:'tea',trackId:null,progress:{none:{}},reviewReceipts:{none:{}}}});
 assert.equal(await deleteUnreviewedVocabulary({vocabularyItem:{deleteMany:async()=>{throw {code:'P2003'}}}} as never,'tea'),false);
 assert.equal(await deleteUnreviewedVocabulary({vocabularyItem:{deleteMany:async()=>({count:1})}} as never,'unused'),true);
});

test('reimport archives missing course words without deleting history or touching manual words',async()=>{
  let query:unknown;
  const { archiveRetiredCourseWords }=await import('../lib/admin-vocabulary-retention');
  const now=new Date();
  await archiveRetiredCourseWords({vocabularyItem:{updateMany:async(q:unknown)=>{query=q}}} as never,'hsk-1',['still-in-deck'],now);
  assert.deepEqual(query,{where:{trackId:'hsk-1',id:{notIn:['still-in-deck']},archivedAt:null},data:{archivedAt:now}});
});
