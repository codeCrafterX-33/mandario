/** Publish only locally reviewed, digest-addressed pronunciation MP3s. No
 * manifest edits, DB writes, fallback storage, deletes, or overwrites. */
import { AwsClient } from "aws4fetch";
import { createHash } from "node:crypto";
import { readFileSync, realpathSync, statSync } from "node:fs";
import { dirname, resolve, sep } from "node:path";
const hex = b => createHash("sha256").update(b).digest("hex");
const shaPattern = /^[0-9a-f]{64}$/;
const options = process.argv.slice(2);
const val = name => options.find(s=>s.startsWith("--"+name+"="))?.slice(name.length+3);
const apply = options.includes("--apply");
const inspect = options.includes("--inspect-storage");
const plan = val("plan"), target = val("expect-storage");
if (options.some(s=>!/^--(?:apply|inspect-storage|plan=.+|expect-storage=[a-f0-9]{64})$/.test(s))
  || new Set(options.map(s=>s.split("=")[0])).size !== options.length
  || !plan || (apply && (!target || inspect)) || (!apply && target)) {
  throw Error("Use --plan=<reviewed-json>; optionally --inspect-storage, or --apply and --expect-storage=<reviewed fingerprint>.");
}
async function run() {
  const planPath = realpathSync(plan), folder = dirname(planPath) + sep;
  const candidates = JSON.parse(readFileSync(planPath,"utf8"));
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 150) throw Error("Expected one finite reviewed batch.");
  const seen = new Set();
  const files = candidates.map(x=>{
    if (!x || typeof x.hanzi!=="string" || !x.hanzi || typeof x.pinyin!=="string" || !x.pinyin
       || !shaPattern.test(x.sha256) || typeof x.file!=="string" || !/^decoded\/[0-9]{2,3}\.mp3$/.test(x.file)
       || x.status!=="verified" || seen.has(x.sha256)) throw Error("Invalid or duplicate reviewed input.");
    const p = realpathSync(resolve(folder,x.file)), size = statSync(p).size;
    if (!p.startsWith(folder) || size<100 || size>4_000_000) throw Error("Input is not a bounded local MP3.");
    const bytes=readFileSync(p);
    if (hex(bytes)!==x.sha256 || !(bytes.subarray(0,3).equals(Buffer.from("ID3"))||(bytes[0]===255&&(bytes[1]&224)===224))) {
      throw Error("Input signature/content digest mismatch.");
    }
    seen.add(x.sha256);
    return {key:"vocabulary/supplemental/"+x.sha256+".mp3",bytes,sha:x.sha256};
  });
  if (!apply&&!inspect) { console.log(`Local review plan valid: ${files.length} unique MP3s. No network access.`); return; }
  const {R2_ENDPOINT,R2_BUCKET,R2_ACCESS_KEY_ID,R2_SECRET_ACCESS_KEY}=process.env;
  const endpoint = new URL(R2_ENDPOINT);
  if (endpoint.protocol!=="https:" || !endpoint.hostname.endsWith(".r2.cloudflarestorage.com") ||
      endpoint.username||endpoint.password||endpoint.search||endpoint.hash||endpoint.pathname!=="/" ||
      !/^[a-z0-9][a-z0-9-]+$/.test(R2_BUCKET??"")||!R2_ACCESS_KEY_ID||!R2_SECRET_ACCESS_KEY) throw Error("Expected configured private Mandario R2 endpoint and bucket.");
  const fingerprint=hex(JSON.stringify([endpoint.origin,R2_BUCKET]));
  if (apply&&target!==fingerprint) throw Error("Storage target differs from reviewed inspection.");
  const client=new AwsClient({accessKeyId:R2_ACCESS_KEY_ID,secretAccessKey:R2_SECRET_ACCESS_KEY,service:"s3",region:"auto",retries:0});
  const obj=key=>new URL(R2_BUCKET+"/"+key,endpoint).toString();
  const get=async(key,method="GET",body,headers={})=>client.fetch(obj(key),{method,body,headers,redirect:"error",signal:AbortSignal.timeout(18_000)});
  async function verifyBytes(key,sha,max) {
    const r=await get(key);
    if (!r.ok||!/^audio\//i.test(r.headers.get("content-type")||"")) {await r.body?.cancel();throw Error("Object is not playable: "+r.status);}
    const reader=r.body.getReader(), hash=createHash("sha256");let count=0;
    try {while(true){const {done,value}=await reader.read(); if(done)break; count+=value.length;if(count>max)throw Error("Remote object larger than reviewed MP3");hash.update(value);}}finally{await reader.cancel();}
    if(hash.digest("hex")!==sha)throw Error("Remote object differs from verified source bytes.");
  }
  // Public app route for this existing anchor yielded this exact file digest.
  // A matching existing private object verifies this is the active course store.
  const anchor="af70a99d1c471251b17ed5aeb38985a301260ce92f4bb288aae03bedebfde69c";
  await verifyBytes("characters/review/"+anchor+".mp3",anchor,4_000_000);
  let present=0,created=0,missing=0;
  for (const f of files) {
    const prior=await get(f.key,"HEAD");await prior.body?.cancel();
    if(prior.ok){await verifyBytes(f.key,f.sha,f.bytes.length);present++;continue;}
    if(prior.status!==404)throw Error("Storage preflight returned "+prior.status);
    missing++;
    if(!apply)continue;
    const w=await get(f.key,"PUT",f.bytes,{"Content-Type":"audio/mpeg","If-None-Match":"*","Cache-Control":"private, max-age=31536000, immutable"});
    await w.body?.cancel();
    if(!w.ok&&w.status!==412)throw Error("Content-addressed upload did not succeed: "+w.status);
    await verifyBytes(f.key,f.sha,f.bytes.length);
    if(w.ok)created++;else present++;
  }
  console.log(JSON.stringify({storageFingerprint:fingerprint,knownProductionBytesMatched:true,planned:files.length,present,missingAtPreflight:missing,created,mode:apply?"conditional-publish":"signed-read-only"}));
}
run().catch(e=>{
 const message=String(e?.message||"");
 console.error(/^([A-Za-z0-9 :,.-]+)$/.test(message)?message:"Storage operation stopped; URL and credential details suppressed.");
 process.exitCode=1;
});
