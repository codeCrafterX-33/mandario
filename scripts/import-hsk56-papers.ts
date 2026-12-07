import type { HskPaperQuestion } from '../lib/hsk-paper-manifest';
import { config } from 'dotenv';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { AnswerOption, QuestionSection } from '../generated/prisma/enums';
import { Prisma } from '../generated/prisma/client';
import { HSK56_PAPER_CODES, hsk56PaperSlug } from '../lib/hsk56-paper-codes';
import { parsePaperConfig, parseQuestionPresentation, paperDuration } from '../lib/hsk-paper';
import { resolveExamMedia } from '../lib/exam-media';
config({path:['.env.local','.env'],quiet:true});
const apply=process.argv.includes('--apply');
const cloud=JSON.parse(await readFile('content/exam-cloud-media.json','utf8'));
const {prismadb:db}=await import('../lib/prismadb');
try {
 for(const code of HSK56_PAPER_CODES){
  const raw=await readFile(`content/exams/${code.toLowerCase()}/paper.json`,'utf8');
  const paper=JSON.parse(raw);const level=Number(code[1]);const slug=hsk56PaperSlug(code);
  const limit=level===5?90:100;const listening=level===5?45:50;
  const timing=parsePaperConfig(paper.paperConfig);
  if(!timing||paper.slug!==slug||paper.code!==code||paper.level!==level||paper.questions.length!==limit||paper.questionCount!==limit||!paper.title.endsWith('Listening and Reading Practice')||timing.writingSeconds!==undefined||timing.readingSeconds!==(level===5?2700:3000)||timing.transferSeconds!==300)throw Error(`${code}: invalid paper`);
  for(const [index,q] of paper.questions.entries()){
   const presentation=parseQuestionPresentation(q.presentation);const count=level===6&&index>=70&&index<80?5:4;
   if(q.id!==`${code.toLowerCase()}-q${String(index+1).padStart(3,'0')}`||q.section!==(index<listening?'LISTENING':'READING')||!presentation||presentation.number!==index+1||q.options.length!==count||q.options.some((o:unknown)=>typeof o!=='string'||!o.trim())||!Object.values(AnswerOption).includes(q.correctAnswer)||!q.options[q.correctAnswer.charCodeAt(0)-65]||(index>=listening&&!(level===6&&index<60)&&!presentation.body))throw Error(`${code}: invalid Q${index+1}`);
  }
  if(!resolveExamMedia(slug,'listening.mp3'))throw Error(`${code}: unregistered audio`);
  if(!apply){console.log(`${code}: validated ${limit} native questions`);continue;}
  if(!cloud[timing.audioUrl]||cloud[timing.audioUrl].resourceType!=='video')throw Error(`${code}: publish audio before database import`);
  const sourceDigest=createHash('sha256').update(raw).digest('hex');
  const result=await db.$transaction(async tx=>{
   const existing=await tx.exam.findUnique({where:{slug},select:{id:true,paperConfig:true,_count:{select:{questions:true}}}});
   if(existing){if((existing.paperConfig as Record<string,unknown>|null)?.sourceDigest===sourceDigest&&existing._count.questions===limit)return 'already imported';throw Error(`${code}: refusing to overwrite existing exam or attempts`);}
   const category=await tx.examCategory.upsert({where:{slug:'hsk-5-6'},update:{},create:{slug:'hsk-5-6',name:'HSK 5–6 Advanced',description:'Advanced Mandarin listening and reading practice.',hskLevel:5}});
   const exam=await tx.exam.create({data:{slug,title:paper.title,categoryId:category.id,price:0,hskLevel:level,examType:'HSK_MOCK',duration:Math.ceil(paperDuration(timing)/60),questionCount:limit,subjects:['Listening','Reading'],allowPinyinToggle:false,paperConfig:{...timing,sourceDigest}}});
   const base=Date.now();
   await tx.question.createMany({data:paper.questions.map((q:HskPaperQuestion,i:number)=>({id:q.id,examId:exam.id,section:q.section as QuestionSection,questionText:q.questionText,optionA:q.options[0],optionB:q.options[1],optionC:q.options[2],optionD:q.options[3],optionE:q.options[4]??'',optionF:'',correctAnswer:q.correctAnswer as AnswerOption,explanation:q.explanation,presentation:q.presentation as Prisma.InputJsonValue,createdAt:new Date(base+i)}))});
   await tx.auditLog.create({data:{action:'HSK_PAPER_IMPORTED',resourceType:'Exam',resourceId:exam.id,source:'SYSTEM',outcome:'SUCCESS',summary:`Imported ${code}: ${limit} source-verified listening and reading questions.`,metadata:{code,sourceDigest,questionCount:limit}}});return 'imported';
  },{maxWait:30000,timeout:60000});console.log(code,result);
 }
}finally{await db.$disconnect();}
