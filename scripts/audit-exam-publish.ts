import { config } from 'dotenv';
import { writeFileSync } from 'node:fs';
config({path:['.env.local','.env'],quiet:true});
const {prismadb:db}=await import('../lib/prismadb');
try {
 const exams=await db.exam.findMany({where:{hskLevel:{in:[1,2,3,4]}},include:{questions:true}});
 const attempts=await db.examAttempt.findMany({select:{id:true,examId:true,status:true,questionSnapshot:true}});
 writeFileSync('tmp/exam-publish/database-before.json',JSON.stringify({exams,attempts}),{mode:0o600});
 console.log(JSON.stringify({exams:exams.length,questions:exams.reduce((n,e)=>n+e.questions.length,0),attempts:attempts.length,backup:'tmp/exam-publish/database-before.json'}));
}finally{await db.$disconnect()}
const assets=[];
const headers={Authorization:'Basic '+Buffer.from(process.env.CLOUDINARY_API_KEY+':'+process.env.CLOUDINARY_API_SECRET).toString('base64')};
for(const resource of ['image','video','raw'])for(const type of ['upload','private','authenticated']) {
 let cursor: string|undefined;
 do {
  const url=new URL(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/resources/${resource}/${type}`);
  url.searchParams.set('max_results','500');if(cursor)url.searchParams.set('next_cursor',cursor);
  const response=await fetch(url,{headers}); const data=await response.json();
  if(!response.ok)throw new Error(`Cloud inventory ${response.status}: ${data.error?.message}`);
  assets.push(...data.resources);cursor=data.next_cursor;
 }while(cursor);
}
writeFileSync('tmp/exam-publish/cloud-inventory.json',JSON.stringify(assets),{mode:0o600});
console.log(JSON.stringify({cloudAssets:assets.length,bytes:assets.reduce((n,a)=>n+a.bytes,0),folders:[...new Set(assets.map(a=>a.public_id.split('/').slice(0,3).join('/')))].slice(0,30)}));
