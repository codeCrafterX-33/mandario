import {config} from 'dotenv';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {HSK56_PAPER_CODES,hsk56PaperSlug} from '../lib/hsk56-paper-codes';
config({path:['.env.local','.env'],quiet:true});
const {prismadb:db}=await import('../lib/prismadb');
const baselineFile='tmp/hsk56-audit/database-baseline.json';
const digest=(v:unknown)=>createHash('sha256').update(JSON.stringify(v)).digest('hex');
try{
 if(process.argv.includes('--baseline')){
  const questions=await db.question.findMany({where:{exam:{hskLevel:{in:[1,2,3,4]}}},orderBy:{id:'asc'},select:{id:true,examId:true,section:true,correctAnswer:true,presentation:true}});
  const attempts=await db.examAttempt.findMany({orderBy:{id:'asc'},select:{id:true,questionSnapshot:true}});
  writeFileSync(baselineFile,JSON.stringify({questions:questions.length,questionDigest:digest(questions),attempts:attempts.map(a=>({id:a.id,digest:digest(a.questionSnapshot)}))}),{mode:0o600});
  console.log(JSON.stringify({baselineQuestions:questions.length,baselineAttemptSnapshots:attempts.length}));
 }else{
  for(const code of HSK56_PAPER_CODES){const expected=JSON.parse(readFileSync(`content/exams/${code.toLowerCase()}/paper.json`,'utf8'));
   const actual=await db.exam.findUniqueOrThrow({where:{slug:hsk56PaperSlug(code)},include:{questions:{orderBy:[{createdAt:'asc'},{id:'asc'}]}}});
   if(actual.questions.length!==expected.questionCount||actual.questionCount!==expected.questionCount||actual.hskLevel!==expected.level)throw Error(`${code}: exam count mismatch`);
   for(const [i,q] of actual.questions.entries()){
    const source=expected.questions[i];const options=[q.optionA,q.optionB,q.optionC,q.optionD,q.optionE,q.optionF??''].filter(Boolean);
    if(q.id!==source.id||q.correctAnswer!==source.correctAnswer||q.section!==source.section||JSON.stringify(options)!==JSON.stringify(source.options)||JSON.stringify(q.presentation)!==JSON.stringify(source.presentation)){
     // JSONB key order is immaterial; compare normalized data with deep equality.
     const {isDeepStrictEqual}=await import('node:util');
     if(!isDeepStrictEqual({id:q.id,answer:q.correctAnswer,section:q.section,options,presentation:q.presentation},{id:source.id,answer:source.correctAnswer,section:source.section,options:source.options,presentation:source.presentation}))throw Error(`${code}: Q${i+1} source mismatch`);
    }
   }
  }
  const baseline=JSON.parse(readFileSync(baselineFile,'utf8'));
  const questions=await db.question.findMany({where:{exam:{hskLevel:{in:[1,2,3,4]}}},orderBy:{id:'asc'},select:{id:true,examId:true,section:true,correctAnswer:true,presentation:true}});
  if(digest(questions)!==baseline.questionDigest)throw Error('Existing HSK 1–4 question data changed');
  const attempts=await db.examAttempt.findMany({where:{id:{in:baseline.attempts.map((a:{id:string})=>a.id)}},select:{id:true,questionSnapshot:true}});const byId=new Map(attempts.map(a=>[a.id,digest(a.questionSnapshot)]));
  for(const a of baseline.attempts)if(byId.get(a.id)!==a.digest)throw Error('An existing attempt snapshot changed');
  console.log(JSON.stringify({verifiedPapers:HSK56_PAPER_CODES.length,questionCounts:await db.exam.groupBy({by:['hskLevel'],_sum:{questionCount:true},_count:true}),preservedQuestions:questions.length,preservedAttemptSnapshots:attempts.length}));
 }
}finally{await db.$disconnect();}
