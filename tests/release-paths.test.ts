import assert from 'node:assert/strict';
import { test } from 'node:test';
import esmock from 'esmock';
import * as React from 'react';
import { mkdtempSync, mkdirSync, readFileSync, existsSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { registeredExamRecordings, resolveExamMedia } from '../lib/exam-media';

const run = (script: string, args: string[], cwd: string, env: Record<string,string>={}) => {
  const r = spawnSync(process.execPath, [script,...args], { cwd, env:{ PATH:process.env.PATH,...env }, encoding:'utf8' });
  return { code:r.status, output:r.stderr + r.stdout };
};

test('exact release: a separately packaged private recording is required even with no original checkout',()=>{
  const dir=mkdtempSync(join(tmpdir(),'mandario-release-paths-'));
  try {
    const src=join(dir,'src'), artifact=join(dir,'artifact'), original=join(src,'storage/exams'), sidecar=join(dir,'mounted');
    const bytes=Buffer.from('a tiny fixture recording');
    const cloud:Record<string,unknown>={};
    for(const {directory:code,slug} of registeredExamRecordings()) {
      mkdirSync(join(src,'content/exams',code),{recursive:true});
      const audioUrl='/api/exam-media/'+slug+'/listening.mp3';
      writeFileSync(join(src,'content/exams',code,'paper.json'),JSON.stringify({code:code.toUpperCase(),slug,paperConfig:{audioUrl}}));
      if(code!=='h10901') cloud[audioUrl]={publicId:'test/'+code,version:1,format:'mp3',resourceType:'video',bytes:18};
    }
    mkdirSync(join(original,'h10901'),{recursive:true}); writeFileSync(join(original,'h10901/listening.mp3'),bytes);
    writeFileSync(join(original,'h10901/private-answer-key.pdf'),'must never be exported');
    writeFileSync(join(src,'content/exam-cloud-media.json'),JSON.stringify(cloud));
    writeFileSync(join(src,'content/exam-local-recordings.json'),JSON.stringify({'h10901/listening.mp3':{bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')}}));
    const release=resolve('scripts/release-exam-media.mjs');
    const make=run(release,['artifact',artifact],src);
    assert.equal(make.code,0,make.output);
    const guard=join(artifact,'check-media.mjs');
    assert.equal(existsSync(guard),true);
    assert.equal(run(release,['pack',sidecar],src).code,0);
    assert.notEqual(run(release,['pack',join(src,'public')],src).code,0,'the release pack cannot be copied to a publicly served folder');
    assert.equal(existsSync(join(sidecar,'h10901/private-answer-key.pdf')),false);
    assert.equal(existsSync(join(sidecar,'h61001/listening.mp3')),false);
    const scoped={MANDARIO_EXAM_MEDIA_ROOT:sidecar};
    assert.notEqual(run(guard,[],artifact).code,0,'source file outside the actual running artifact must not satisfy the gate');
    assert.equal(run(guard,[],artifact,scoped).code,0);
    assert.notEqual(run(guard,[],artifact,{...scoped,VERCEL:'1'}).code,0,'function-only hosting must fail before promotion');
    assert.notEqual(run(release,['release-check'],src).code,0,'an unconfigured traced release must refuse the source-directory fallback');
    assert.equal(run(release,['release-check'],src,scoped).code,0);
    writeFileSync(join(sidecar,'h10901/listening.mp3'),'bad');
    assert.notEqual(run(guard,[],artifact,scoped).code,0,'truncation should block startup');
    writeFileSync(join(sidecar,'h10901/listening.mp3'),Buffer.alloc(bytes.length));
    assert.notEqual(run(guard,['--hash'],artifact,scoped).code,0,'package smoke should catch corruption even with an identical size');
  } finally {rmSync(dir,{recursive:true,force:true});}
});

test('actual protected resolver uses the configured server-private recording root while leaving cloud question assets independent',()=>{
  const old=process.env.MANDARIO_EXAM_MEDIA_ROOT;
  process.env.MANDARIO_EXAM_MEDIA_ROOT='/mnt/mandario-recordings';
  try {
    assert.equal(resolveExamMedia('hsk-1-h10901','listening.mp3')?.filename,'/mnt/mandario-recordings/h10901/listening.mp3');
    assert.equal(resolveExamMedia('hsk-1-h10901','q1.webp')?.filename,join(process.cwd(),'storage/exams/h10901/q1.webp'));
  } finally {if(old===undefined)delete process.env.MANDARIO_EXAM_MEDIA_ROOT; else process.env.MANDARIO_EXAM_MEDIA_ROOT=old;}
});

test('the protected route streams a signed-in learner’s ranged audio from a private artifact mount', async()=>{
  const dir=mkdtempSync(join(tmpdir(),'mandario-private-audio-'));
  const old=process.env.MANDARIO_EXAM_MEDIA_ROOT;
  try {
    mkdirSync(join(dir,'h10901')); writeFileSync(join(dir,'h10901/listening.mp3'),'0123456789');
    process.env.MANDARIO_EXAM_MEDIA_ROOT=dir;
    const route=await esmock.strict(resolve('app/api/exam-media/[slug]/[file]/route.ts'),{
      '@clerk/nextjs/server': { auth:async()=>({userId:'fixture-learner'}) },
      [resolve('lib/course-membership.ts')]: {canAccessLearningLibrary:async()=>true},
      [resolve('lib/prismadb.ts')]: {prismadb:{exam:{findUnique:async()=>({id:'fixture-exam'})}}},
      [resolve('lib/exam-cloud-media.ts')]: {examCloudMediaUrl:()=>null},
    });
    const res=await route.GET(new Request('http://localhost/api/exam-media/hsk-1-h10901/listening.mp3',{headers:{Range:'bytes=2-5'}}),{params:Promise.resolve({slug:'hsk-1-h10901',file:'listening.mp3'})});
    assert.equal(res.status,206);assert.equal(res.headers.get('content-range'),'bytes 2-5/10');assert.equal(await res.text(),'2345');
  } finally {if(old===undefined)delete process.env.MANDARIO_EXAM_MEDIA_ROOT; else process.env.MANDARIO_EXAM_MEDIA_ROOT=old; rmSync(dir,{recursive:true,force:true});}
});

test('optional decorative renderer never starts for reduced motion or crashes page on missing WebGL',async()=>{
  const {optionalParticleRenderer}=await import('../lib/optional-particle-renderer');
  let calls=0;
  const create=()=>{calls++; return {ready:true};};
  assert.equal(optionalParticleRenderer(true,create),null); assert.equal(calls,0);
  assert.equal(optionalParticleRenderer(false,()=>{throw Error('Error creating WebGL context.');}),null);
  assert.deepEqual(optionalParticleRenderer(false,create),{ready:true}); assert.equal(calls,1);
});

test('the landing canvas mounts a static character without registering frames when GPU setup fails or motion is reduced',async()=>{
  const originals = new Map(['document','window','React'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
  try {
    for (const reduced of [false,true]) {
      const classes=new Set<string>(); let constructors=0,frames=0;
      let cleanup:(()=>void)|undefined;
      Object.assign(globalThis,{React,document:{body:{classList:{add:(v:string)=>classes.add(v),remove:(v:string)=>classes.delete(v)}}},window:{innerWidth:800,innerHeight:600,devicePixelRatio:1,requestAnimationFrame:()=>{frames++;}}});
      const {LithoParticleCanvas}=await esmock.strict(resolve('components/litho/LithoParticleCanvas.tsx'),{
        react:{useRef:()=>({current:{dataset:{}}}),useSyncExternalStore:()=>reduced,useEffect:(fn:()=>()=>void)=>{cleanup=fn();}},
        three:{WebGLRenderer:class {constructor(){constructors++; throw Error('WebGL2 unavailable');}}},
        gsap:{default:{registerPlugin:()=>{throw Error('No graphics plugin should be initialized here');}}},
        'gsap/ScrollTrigger':{ScrollTrigger:{}},
      });
      const tree=LithoParticleCanvas({rootRef:{current:null},chars:['汉','学','通']});
      assert.equal(tree.props['aria-hidden'],'true');assert.equal(tree.props.children.props.children,'汉');
      assert.equal(constructors,reduced ? 0 : 1);assert.equal(frames,0);assert.equal(classes.has('litho-active'),true);
      cleanup?.();assert.equal(classes.size,0);
    }
  } finally {for(const [k,desc] of originals){if(desc)Object.defineProperty(globalThis,k,desc);else Reflect.deleteProperty(globalThis,k);}}
});

test('staging build accepts only test services, production build accepts only live services',()=>{
  const script=resolve('scripts/check-production-env.mjs');
  const cwd=mkdtempSync(join(tmpdir(),'mandario-synthetic-env-'));
  try {
    const common={DATABASE_URL:'postgres://test.invalid/staging',DIRECT_URL:'postgres://test.invalid/staging',NEXT_PUBLIC_APP_URL:'https://staging.example.test',CLERK_WEBHOOK_SIGNING_SECRET:'whsec_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',CLOUDINARY_CLOUD_NAME:'test',CLOUDINARY_API_SECRET:'fixture'};
    const testEnv={...common,NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:'pk_test_synthetic',CLERK_SECRET_KEY:'sk_test_synthetic',STRIPE_SECRET_KEY:'sk_test_synthetic'};
    const liveEnv={...common,NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY:'pk_live_synthetic',CLERK_SECRET_KEY:'sk_live_synthetic',STRIPE_SECRET_KEY:'sk_live_synthetic'};
    assert.equal(run(script,['--staging'],cwd,testEnv).code,0); assert.notEqual(run(script,['--staging'],cwd,liveEnv).code,0);
    assert.equal(run(script,[],cwd,liveEnv).code,0); assert.notEqual(run(script,[],cwd,testEnv).code,0);
    assert.notEqual(run(script,['--staging'],cwd,{...testEnv,STRIPE_SECRET_KEY:liveEnv.STRIPE_SECRET_KEY}).code,0);
  } finally {rmSync(cwd,{recursive:true,force:true});}
});

test('CI opts into a socket-only PostgreSQL suite and release commands include media guards',()=>{
  const flow=readFileSync('.github/workflows/verify.yml','utf8');
  const pkg=JSON.parse(readFileSync('package.json','utf8')).scripts;
  assert.match(flow,/MANDARIO_TEST_POSTGRES:\s*["']?1/); assert.match(flow,/test:postgres/); assert.match(flow,/branches:.*codex\/mandario-staging/);
  assert.match(pkg['prestart'],/check-media/); assert.match(pkg['staging:build'],/staging/);
  assert.match(pkg['staging:build'],/media:check-release/); assert.match(pkg['deploy:build'],/media:check-release/);
});
