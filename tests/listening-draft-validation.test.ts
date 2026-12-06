import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {execFileSync} from 'node:child_process';
import {validateListeningDraft, loadListeningLessons} from '../scripts/validate-listening-draft.mjs';
const file = 'content/listening/hsk2-06-at-the-shop.json';
const episode = JSON.parse(readFileSync(file,'utf8'));
test('preflight validates evidence and flags title leaks without claiming semantic coverage', () => {
 const lessons=loadListeningLessons();
 const current=validateListeningDraft(episode,lessons);
 assert.deepEqual(current.errors,[]);
 assert.ok(current.cumulativeVocabularyCount > 150);
 assert.ok(!current.warnings.some((w:string)=>w.startsWith('Question 1:')));
 const bad=structuredClone(episode); bad.questions[0].options[0]='Buying clothes at the shop'; bad.questions[0].line=999;
 const result=validateListeningDraft(bad,lessons);
 assert.ok(result.errors.length); assert.ok(result.warnings.some((w:string)=>w.includes('title overlaps')));
});
test('generation dry run needs no key and leaves checkpoint untouched', () => {
 const snapshot=()=>existsSync('tmp/listening/generation-checkpoint.json') ? readFileSync('tmp/listening/generation-checkpoint.json','utf8') : null;
 const before=snapshot();
 const output=execFileSync(process.execPath,['scripts/generate-listening-pilot.mjs','hsk2-06-at-the-shop','--revision=phase1-test','--dry-run'],{env:{...process.env,GEMINI_API_KEY:''},encoding:'utf8',stdio:['ignore','pipe','pipe']});
 assert.ok(output.includes('"networkRequests":0'));
 assert.ok(output.includes('takes/hsk2-06-at-the-shop/phase1-test.wav'));
 assert.equal(snapshot(),before);
});


test('an existing take cannot be overwritten by a changed request', () => {
 const root=mkdtempSync(path.join(tmpdir(),'mandario-take-test-'));
 try {
  mkdirSync(path.join(root,'content/listening'),{recursive:true});
  mkdirSync(path.join(root,'content/course/hsk-2/lessons'),{recursive:true});
  writeFileSync(path.join(root,file),JSON.stringify(episode));
  writeFileSync(path.join(root,'content/course/hsk-2/lessons/lesson-07.json'),JSON.stringify({slug:episode.prerequisite,trackId:'hsk-2',number:7,words:[],grammar:[]}));
  const target=path.join(root,'tmp/listening/takes/hsk2-06-at-the-shop/test.wav');
  mkdirSync(path.dirname(target),{recursive:true}); writeFileSync(target,'preserved-master');
  const blockFetch='data:text/javascript,globalThis.fetch=()=>{throw new Error("NETWORK_MUST_NOT_RUN")};';
  assert.throws(()=>execFileSync(process.execPath,['--import',blockFetch,path.resolve('scripts/generate-listening-pilot.mjs'),'hsk2-06-at-the-shop','--revision=test'],{cwd:root,env:{...process.env,GEMINI_API_KEY:'test-only'},stdio:'pipe'}), /different recording already exists/);
  assert.equal(readFileSync(target,'utf8'),'preserved-master');
  assert.ok(!existsSync(path.join(root,'tmp/listening/generation-checkpoint.json')));
 } finally { rmSync(root,{recursive:true,force:true}); }
});
