import {config}from'dotenv';import{readFileSync,writeFileSync,mkdirSync,existsSync}from'node:fs';import{execFileSync}from'node:child_process';import{createHash}from'node:crypto';
config({path:['.env.local','.env'],quiet:true});
const inventory=JSON.parse(readFileSync('tmp/exam-publish/cloud-inventory.json','utf8'));
const backup=JSON.parse(readFileSync('tmp/exam-publish/database-before.json','utf8'));
let references=JSON.stringify(backup);
const paths=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{maxBuffer:20*1024*1024}).toString().split('\0');
for(const path of paths){if(!path||path.startsWith('storage/')||path.startsWith('tmp/')||! /\.(?:tsx?|mjs|js|json|css|md)$/.test(path))continue;references+='\n'+readFileSync(path,'utf8');}
const candidates=inventory.filter(a=>a.public_id.startsWith('samples/')||/^cld-sample(?:-\d+)?$/.test(a.public_id)||a.public_id==='sample').filter(a=>!references.includes(a.public_id));
writeFileSync('tmp/exam-publish/unused-sample-plan.json',JSON.stringify(candidates,null,2));
console.log(JSON.stringify({confirmedUnreferencedVendorSamples:candidates.length,bytes:candidates.reduce((n,a)=>n+a.bytes,0),apply:process.argv.includes('--apply')}));
if(!process.argv.includes('--apply'))process.exit();
mkdirSync('tmp/exam-publish/deleted-sample-backups',{recursive:true});
const results=[];
for(const asset of candidates){
 const filename=`tmp/exam-publish/deleted-sample-backups/${asset.asset_id}.${asset.format??'bin'}`;
 if(!existsSync(filename)){
  const response=await fetch(asset.secure_url);if(!response.ok)throw new Error(`Cannot back up ${asset.public_id}: ${response.status}`);
  const bytes=Buffer.from(await response.arrayBuffer());if(bytes.length!==asset.bytes)throw new Error(`Backup size mismatch ${asset.public_id}`);
  writeFileSync(filename,bytes,{mode:0o600});
 }
 const params={invalidate:'true',public_id:asset.public_id,timestamp:String(Math.floor(Date.now()/1000)),type:asset.type};
 const signature=createHash('sha1').update(Object.entries(params).sort().map(([k,v])=>`${k}=${v}`).join('&')+process.env.CLOUDINARY_API_SECRET).digest('hex');
 const response=await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/${asset.resource_type}/destroy`,{method:'POST',body:new URLSearchParams({...params,api_key:process.env.CLOUDINARY_API_KEY,signature})});
 const data=await response.json();if(!response.ok||!['ok','not found'].includes(data.result))throw new Error(`Deletion failed ${asset.public_id}`);
 results.push({publicId:asset.public_id,bytes:asset.bytes,result:data.result,backup:filename});
 writeFileSync('tmp/exam-publish/deleted-sample-results.json',JSON.stringify(results,null,2));
}
console.log(JSON.stringify({deleted:results.length,freedBytes:results.reduce((n,r)=>n+r.bytes,0)}));
