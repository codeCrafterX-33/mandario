import { config } from 'dotenv';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
config({ path: ['.env.local', '.env'], quiet: true });
const cloud = process.env.CLOUDINARY_CLOUD_NAME;
const key = process.env.CLOUDINARY_API_KEY;
const secret = process.env.CLOUDINARY_API_SECRET;
if (!cloud || !key || !secret) throw new Error('Cloudinary configuration missing');
const checkpointFile = 'tmp/exam-publish/cloud-upload-checkpoint.json';
const uploaded = existsSync(checkpointFile) ? JSON.parse(readFileSync(checkpointFile, 'utf8')) : {};
const files = new Map();
const urls = new Map();
const existingManifest = existsSync('content/exam-cloud-media.json') ? JSON.parse(readFileSync('content/exam-cloud-media.json','utf8')) : {};
const assetListIndex = process.argv.indexOf('--asset-list');
const requestedUrls = assetListIndex !== -1 ? JSON.parse(readFileSync(process.argv[assetListIndex + 1], 'utf8')) : process.argv.includes('--native-choices')
  ? JSON.parse(readFileSync('tmp/hsk2-native-picture-assets.json','utf8')) : [];
if (assetListIndex === -1 && !process.argv.includes('--native-choices')) for (const level of [1,2,3,4]) for (const kind of ['media','examples']) {
  const index = JSON.parse(readFileSync(`content/hsk${level}-question-${kind}.json`, 'utf8'));
  for (const entry of Object.values(index)) requestedUrls.push(...(Array.isArray(entry) ? entry : entry.images));
}
for (const url of requestedUrls) {
  const [slug, filename] = url.split('/').slice(-2);
  const file = `storage/exams/${slug.replace(/^hsk-[1-6]-/, '')}/${filename}`;
  const hash = createHash('sha256').update(readFileSync(file)).digest('hex');
  files.set(hash,file); urls.set(url,hash);
}
console.log(JSON.stringify({references:urls.size, uniqueFiles:files.size, alreadyUploaded:Object.keys(uploaded).length}));
const queue = [...files].filter(([hash]) => !uploaded[hash]);
let cursor=0, failed=0;
async function worker() {
  while (cursor < queue.length) {
    const [hash,file] = queue[cursor++];
    const resourceType = file.endsWith('.mp3') ? 'video' : 'image';
    const publicId = `mandario/exams/${resourceType === 'video' ? 'audio' : 'question-media'}/${hash}`;
    for (let attempt=0; attempt<4; attempt++) {
      try {
        const timestamp = Math.floor(Date.now()/1000);
        const params = {overwrite:'false',public_id:publicId,timestamp:String(timestamp),type:'authenticated'};
        const canonical=Object.entries(params).sort().map(([k,v])=>`${k}=${v}`).join('&');
        const signature=createHash('sha1').update(canonical+secret).digest('hex');
        const form=new FormData();
        for(const [k,v] of Object.entries({...params,api_key:key,signature})) form.set(k,v);
        form.set('file',new Blob([readFileSync(file)],{type:resourceType === 'video' ? 'audio/mpeg' : 'image/webp'}),resourceType === 'video' ? 'listening.mp3' : 'question.webp');
        const res=await fetch(`https://api.cloudinary.com/v1_1/${cloud}/${resourceType}/upload`,{method:'POST',body:form,signal:AbortSignal.timeout(90000)});
        const data=await res.json();
        if(!res.ok || !data.public_id) throw new Error(`Upload ${res.status}: ${data.error?.message??'no asset'}`);
        uploaded[hash]={publicId:data.public_id,version:data.version,format:data.format,bytes:data.bytes,assetId:data.asset_id,resourceType};
        writeFileSync(checkpointFile,JSON.stringify(uploaded));
        if(Object.keys(uploaded).length%100===0)console.log(`Uploaded ${Object.keys(uploaded).length}/${files.size}`);
        break;
      }catch(error){
        if(attempt===3){failed++;console.error(file,error.message);}
        else await new Promise(r=>setTimeout(r,1000*(attempt+1)));
      }
    }
  }
}
await Promise.all(Array.from({length:8},worker));
if(failed)throw new Error(`${failed} uploads failed; rerun to resume`);
const assets={...existingManifest,...Object.fromEntries([...urls].map(([url,hash])=>[url,uploaded[hash]]))};
writeFileSync('content/exam-cloud-media.json',JSON.stringify(assets,null,2)+'\n');
console.log(JSON.stringify({complete:true, references:urls.size, uniqueAssets:Object.keys(uploaded).length}));
