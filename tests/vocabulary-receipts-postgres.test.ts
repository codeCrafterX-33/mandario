import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client';
import { archiveRetiredCourseWords, deleteUnreviewedVocabulary } from '../lib/admin-vocabulary-retention';
import { recordVocabularyAnswer } from '../lib/vocabulary-answer-store';

// Never uses a configured DATABASE_URL. The temp cluster listens only on its private socket.
test('PostgreSQL deduplicates retries, rolls back receipt failures and retains reviewed words', {skip:process.env.MANDARIO_TEST_POSTGRES!=='1',timeout:90_000}, async()=>{
  const root=mkdtempSync('/tmp/mandario-vocab-test-'), data=join(root,'data');
  const run=(binary:string,args:string[])=>execFileSync(binary,args,{env:{...process.env,LC_ALL:'C'},stdio:'pipe'});
  let client:PrismaClient|undefined;
  try {
    run('initdb',['-D',data,'-U','voc_test','--auth-local=trust','--auth-host=reject','--no-locale','-E','UTF8']);
    run('pg_ctl',['-D',data,'-l',join(root,'pg.log'),'-w','-o',`-c listen_addresses='' -c unix_socket_directories='${root}' -c max_connections=16 -c shared_buffers=8MB -c max_parallel_workers=0 -c max_wal_senders=0`,'start']);
    const sql=(args:string[])=>run('psql',['-X','-v','ON_ERROR_STOP=1','-h',root,'-p','5432','-U','voc_test','-d','postgres',...args]);
    for(const m of readdirSync('prisma/migrations',{withFileTypes:true}).filter(d=>d.isDirectory()).map(d=>d.name).sort()) sql(['-f',resolve('prisma/migrations',m,'migration.sql')]);
    client=new PrismaClient({adapter:new PrismaPg({host:root,port:5432,user:'voc_test',database:'postgres',max:4})});
    const db=client;
    await db.user.createMany({data:[{id:'A'},{id:'B'}]});
    await db.vocabularyItem.createMany({data:['tea','unused'].map(id=>({id,hanzi:id,pinyin:id,english:id,hskLevel:1}))});
    const event={operationId:crypto.randomUUID(),vocabularyId:'tea',correct:true};
    const first=await Promise.all(Array.from({length:6},()=>recordVocabularyAnswer(db,'A',event)));
    assert.ok(first.every(a=>a.masteryLevel===1));
    await assert.rejects(recordVocabularyAnswer(db,'A',{...event,correct:false}),/receipt/);
    const later=await recordVocabularyAnswer(db,'A',{...event,operationId:crypto.randomUUID()});
    assert.equal(later.masteryLevel,2);
    assert.equal((await recordVocabularyAnswer(db,'A',event)).masteryLevel,2);
    assert.equal((await recordVocabularyAnswer(db,'B',event)).masteryLevel,1);
    assert.equal(await deleteUnreviewedVocabulary(db,'tea'),false);
    await assert.rejects(db.vocabularyItem.delete({where:{id:'tea'}}),e=>(e as {code:string}).code==='P2003');
    assert.equal(await deleteUnreviewedVocabulary(db,'unused'),true);
    assert.equal((await db.vocabularyProgress.findUniqueOrThrow({where:{userId_vocabularyId:{userId:'A',vocabularyId:'tea'}}})).correctCount,2);
    assert.equal(await db.vocabularyReviewReceipt.count(),3);
    // A failure after claiming the receipt must roll back both parts.
    const retry={...event,operationId:crypto.randomUUID()};
    sql(['-c', 'ALTER TABLE vocabulary_progress ADD CONSTRAINT test_transient_count CHECK ("correctCount" <= 2)']);
    await assert.rejects(recordVocabularyAnswer(db,'A',retry));
    assert.equal(await db.vocabularyReviewReceipt.count({where:{operationId:retry.operationId}}),0);
    sql(['-c', 'ALTER TABLE vocabulary_progress DROP CONSTRAINT test_transient_count']);
    assert.equal((await recordVocabularyAnswer(db,'A',retry)).masteryLevel,3);
    await db.vocabularyItem.update({where:{id:'tea'},data:{trackId:'hsk-1'}});
    await archiveRetiredCourseWords(db,'hsk-1',[]);
    assert.equal(await db.vocabularyItem.count({where:{id:'tea',archivedAt:null}}),0);
    assert.equal((await db.vocabularyProgress.findUniqueOrThrow({where:{userId_vocabularyId:{userId:'A',vocabularyId:'tea'}}})).correctCount,3);
  } finally {
    await client?.$disconnect();
    try {if(existsSync(join(data,'postmaster.pid')))run('pg_ctl',['-D',data,'-m','fast','-w','stop'])}
    finally {rmSync(root,{recursive:true,force:true})}
  }
});
