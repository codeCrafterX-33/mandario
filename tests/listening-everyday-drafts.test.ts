import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {listeningEpisodes} from '../lib/listening-curriculum';
import {validateListeningDraft,loadListeningLessons} from '../scripts/validate-listening-draft.mjs';
const ids=['hsk1-everyday-new-friend','hsk1-everyday-shared-meal','hsk1-everyday-before-home'];
const lessons=loadListeningLessons();
test('standalone everyday episodes retain four supported questions and vocabulary ceilings',()=>{
 for(const id of ids){
  const episode=JSON.parse(readFileSync(`content/listening/${id}.json`,'utf8'));
  const result=validateListeningDraft(episode,lessons);
  assert.deepEqual(result.errors,[]);
  assert.ok(!result.warnings.some((w:string)=>w.startsWith('Length')||w.startsWith('Question')));
  assert.equal(episode.prerequisite,undefined);
  assert.ok(episode.vocabularyThrough);
  assert.equal(episode.questions.length,4);
  assert.equal(episode.intentCues.length,episode.lines.length);
  assert.ok(episode.lines.every((line:string[])=>line.length===4&&line.every(Boolean)&&!line.includes('PENDING')));
  const ready=listeningEpisodes.find(e=>e.id===id);
  assert.ok(ready);
  assert.equal(ready.starts.length,ready.lines.length);
  assert.equal(ready.lineAudioKeys.length,ready.lines.length);
 }
});
test('a standalone scene still requires a known level-matched vocabulary ceiling',()=>{
 const episode=JSON.parse(readFileSync(`content/listening/${ids[0]}.json`,'utf8'));
 assert.ok(validateListeningDraft({...episode,vocabularyThrough:undefined},lessons).errors.length);
 assert.ok(validateListeningDraft({...episode,trackId:'hsk-2'},lessons).errors.length);
});
