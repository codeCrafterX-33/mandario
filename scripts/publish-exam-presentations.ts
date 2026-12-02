import { config } from 'dotenv';
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { mapStoredQuestions, type StoredQuestion } from '../lib/exam-questions';
import { answerReviewSignature } from '../lib/answer-review-signature';
import { Prisma } from '../generated/prisma/client';
config({path:['.env.local','.env'],quiet:true});
const sources=new Map<string, StoredQuestion>();
for(const folder of readdirSync('content/exams',{withFileTypes:true}).filter(x=>x.isDirectory())) {
 try{
 const paper=JSON.parse(readFileSync(`content/exams/${folder.name}/paper.json`,'utf8'));
 for(const q of paper.questions) sources.set(q.id,{...q,pinyin:null,englishTranslation:null,audioUrl:null,optionA:q.options[0],optionB:q.options[1],optionC:q.options[2]??'',optionD:q.options[3]??'',optionE:q.options[4]??'',optionF:q.options[5]??''});
 }catch(error){if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error}
}
const {prismadb:db}=await import('../lib/prismadb');
try {
 const rows=await db.question.findMany({select:{id:true,examId:true,section:true,questionText:true,pinyin:true,englishTranslation:true,audioUrl:true,optionA:true,optionB:true,optionC:true,optionD:true,optionE:true,optionF:true,correctAnswer:true,explanation:true,presentation:true,updatedAt:true}});
 const changes=[];const skipped=[];
 for(const row of rows){
  const source=sources.get(row.id);if(!source)continue;
  const normalized=mapStoredQuestions([row])[0];
  const expected=mapStoredQuestions([source])[0];
  if(answerReviewSignature(normalized)!==answerReviewSignature(expected)){skipped.push(row.id);continue;}
  const data={presentation:(normalized.presentation??Prisma.JsonNull) as Prisma.InputJsonValue,optionA:normalized.options[0]??'',optionB:normalized.options[1]??'',optionC:normalized.options[2]??'',optionD:normalized.options[3]??'',optionE:normalized.options[4]??'',optionF:normalized.options[5]??''};
  const after=mapStoredQuestions([{...row,...data}])[0];
  if(answerReviewSignature(after)!==answerReviewSignature(normalized))throw new Error(`Normalization not stable: ${row.id}`);
  if(JSON.stringify(data.presentation)===JSON.stringify(row.presentation)&&['optionA','optionB','optionC','optionD','optionE','optionF'].every(k=>data[k as keyof typeof data]===row[k as keyof typeof row]))continue;
  changes.push({id:row.id,examId:row.examId,updatedAt:row.updatedAt,data});
 }
 writeFileSync('tmp/exam-publish/presentation-plan.json',JSON.stringify({changes,skipped}),{mode:0o600});
 console.log(JSON.stringify({changes:changes.length,skippedDifferentSource:skipped.length,sampleSkipped:skipped.slice(0,8),apply:process.argv.includes('--apply')}));
 if(process.argv.includes('--apply')) {
  const backup=await db.question.findMany({where:{id:{in:changes.map(c=>c.id)}}});
  writeFileSync('tmp/exam-publish/questions-before-apply.json',JSON.stringify(backup),{mode:0o600});
  await db.$transaction(async tx=>{
   const payload=changes.map(c=>({id:c.id,examId:c.examId,updatedAt:c.updatedAt.toISOString(),...c.data}));
   const count=await tx.$executeRaw(Prisma.sql`UPDATE "questions" q SET "presentation"=u.presentation, "optionA"=u."optionA", "optionB"=u."optionB", "optionC"=u."optionC", "optionD"=u."optionD", "optionE"=u."optionE", "optionF"=u."optionF", "updatedAt"=NOW()
     FROM jsonb_to_recordset(${JSON.stringify(payload)}::jsonb) AS u(id text, "examId" text, "updatedAt" timestamptz, presentation jsonb, "optionA" text, "optionB" text, "optionC" text, "optionD" text, "optionE" text, "optionF" text)
     WHERE q.id=u.id AND q."examId"=u."examId" AND q."updatedAt"=u."updatedAt"`);
   if(count!==changes.length)throw new Error(`Concurrent question edit: expected ${changes.length}, updated ${count}`);
   await tx.auditLog.create({data:{action:'HSK_QUESTION_PRESENTATIONS_PUBLISHED',resourceType:'Question',source:'SYSTEM',outcome:'SUCCESS',summary:`Published ${changes.length} question presentations; answer keys and attempt snapshots unchanged.`,metadata:{count:changes.length,skipped:skipped.length}}});
  },{maxWait:30000,timeout:300000});
  const actual=await db.question.findMany({where:{id:{in:changes.map(c=>c.id)}}});
  for(const row of actual){const desired=changes.find(c=>c.id===row.id)!;if(JSON.stringify(row.presentation)!==JSON.stringify(desired.data.presentation)){
    // JSONB reorders object keys; compare semantic normalized signatures.
    const before=backup.find(b=>b.id===row.id)!;
    if(answerReviewSignature(mapStoredQuestions([row])[0])!==answerReviewSignature(mapStoredQuestions([before])[0]))throw new Error(`Read-back mismatch: ${row.id}`);
  }}
  console.log(`Verified ${actual.length} persisted presentations`);
 }
}finally{await db.$disconnect()}
