import assert from 'node:assert/strict';
import path from 'node:path';
import {existsSync} from 'node:fs';
import {listeningHeaderImage} from '../app/learn/hsk/listening/header-art';
import {test} from 'node:test';
import esmock from 'esmock';
import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {listeningEpisodes} from '../lib/listening-curriculum';
import {hsk3Lessons} from '../lib/chinese-course';
import {validateListeningDraft,loadListeningLessons} from '../scripts/validate-listening-draft.mjs';

Object.assign(globalThis,{React});
const root=process.cwd();

const hsk3Episodes=listeningEpisodes.filter(e=>e.trackId==='hsk-3');
const lessons=loadListeningLessons();

test('HSK 3 Listening Lab has one episode per lesson in order',()=>{
 assert.equal(hsk3Episodes.length,12);
 assert.deepEqual(hsk3Episodes.map(e=>e.prerequisite),hsk3Lessons.map(l=>l.slug));
});

test('Each published Listening Lab episode has a distinct header asset',()=>{
 const headers=listeningEpisodes.map(e=>listeningHeaderImage(e.id));
 assert.equal(new Set(headers).size,listeningEpisodes.length);
 for(const header of headers) assert.ok(header&&existsSync(path.join(root,'public',header)));
});

for(const {id} of hsk3Episodes) test(`${id} has sustained listening, evidence-backed questions and a linked lesson`,()=>{
 const episode=listeningEpisodes.find(e=>e.id===id);
 assert.ok(episode);
 const validation=validateListeningDraft(episode,lessons);
 assert.deepEqual(validation.errors,[]);
 const lesson=hsk3Lessons.find(l=>l.slug===episode.prerequisite);
 assert.ok(lesson);
 const [min,max]=lesson.number<=4?[320,400]:lesson.number<=8?[380,470]:[450,550];
 assert.ok(validation.hanzi>=min&&validation.hanzi<=max);
 assert.ok(!validation.warnings.some((w:string)=>w.startsWith('Question')));
 assert.equal(episode.lines.length,16);
 assert.equal(episode.intentCues?.length,episode.lines.length);
 assert.equal(episode.questions.length,5);
 assert.ok(episode.questions.some(q=>/[\u3400-\u9fff]/u.test(q.prompt)));
 assert.ok(episode.starts.at(-1)!>episode.starts[0]);
 assert.equal(hsk3Lessons.find(l=>l.slug===episode.prerequisite)?.listening?.id,episode.id);
});

test('Listening Lab selects each published level and its own recording manifest',async()=>{
 const {default:Page}=await esmock.strict(path.join(root,'app/learn/hsk/listening/page.tsx'),{
  'next/link':{default:({href,children,...props}:{href:string;children:React.ReactNode})=>React.createElement('a',{href,...props},children)},
  '@clerk/nextjs/server':{auth:()=>{throw new Error('Unconfigured preview must not require authentication');}},
  [path.join(root,'lib/env-flags.ts')]:{isDatabaseConfigured:()=>false,isClerkConfigured:()=>false},
  [path.join(root,'lib/prismadb.ts')]:{prismadb:{}},
  [path.join(root,'app/learn/hsk/listening/practice.tsx')]:{ListeningPractice:({episode,audioUrl,lineAudioUrls}:{episode:{id:string};audioUrl:string;lineAudioUrls:string[]})=>React.createElement('div',{'data-episode':episode.id,'data-audio':audioUrl,'data-lines':lineAudioUrls.join(',')})},
  [path.join(root,'app/learn/hsk/listening/episode-nav.tsx')]:{EpisodeNav:()=>null},
  [path.join(root,'components/mascot/LaoshiToast.tsx')]:{LaoshiToastViewport:()=>null},
  [path.join(root,'app/learn/hsk/listening/listening.css')]:{},
 });
 for(const track of ['hsk-1','hsk-2','hsk-3','hsk-4','unknown']){
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track})}));
  const actual=track==='unknown'?'hsk-1':track;
  const episode=listeningEpisodes.find(e=>e.trackId===actual)!;
  assert.ok(html.includes(`data-episode="${episode.id}"`),track);
  assert.ok(html.includes(`Listening Lab`));
  assert.ok(html.includes('https://res.cloudinary.com/'));
  if(actual==='hsk-3'){
   assert.ok(html.includes('/mandario/listening/hsk-3/'));
   assert.ok(html.includes('href="/learn/hsk/listening?track=hsk-3" aria-current="page"'));
  }
 }
 const hsk4Second=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-4',episode:'2'})}));
 assert.ok(hsk4Second.includes('data-episode="hsk4-02-clearing-the-air"'));
 assert.ok(hsk4Second.includes('/images/mandario/listening/clearing-the-air.webp'));
 assert.ok(hsk4Second.includes('/mandario/listening/hsk-4/'));
 const second=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:'2'})}));
 assert.ok(second.includes('data-episode="hsk3-02-library-meeting"'));
 assert.ok(second.includes('A change of meeting place'));
 assert.ok(second.includes('/mandario/listening/hsk-3/'));
 const third=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:'3'})}));
 assert.ok(third.includes('data-episode="hsk3-03-guest-visit"'));
 assert.ok(third.includes('Getting ready for guests'));
 assert.ok(third.includes('/mandario/listening/hsk-3/'));
 const fourth=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:'4'})}));
 assert.ok(fourth.includes('data-episode="hsk3-03-quiet-practice"'));
 assert.ok(fourth.includes('Practising with a friend'));
 assert.ok(fourth.includes('/mandario/listening/hsk-3/'));
 const sixth=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:'6'})}));
 assert.ok(sixth.includes('data-episode="hsk3-05-missing-key"'));
 assert.ok(sixth.includes('Just before leaving'));
 assert.ok(sixth.includes('/images/mandario/listening/just-before-leaving.webp'));
 const seventh=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:'7'})}));
 assert.ok(seventh.includes('data-episode="hsk3-06-shirt-choice"'));
 assert.ok(seventh.includes('A shirt that fits'));
 assert.ok(seventh.includes('/images/mandario/listening/a-shirt-that-fits.webp'));
 const eighth=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:'8'})}));
 assert.ok(eighth.includes('data-episode="hsk3-07-new-neighbor"'));
 assert.ok(eighth.includes('A neighbor’s welcome'));
 assert.ok(eighth.includes('/images/mandario/listening/a-neighbors-welcome.webp'));
 for(const [index,episode] of hsk3Episodes.slice(8).entries()){
  const html=renderToStaticMarkup(await Page({searchParams:Promise.resolve({track:'hsk-3',episode:String(index+9)})}));
  assert.ok(html.includes('data-episode="'+episode.id+'"'));
  assert.ok(html.includes(listeningHeaderImage(episode.id)!));
 }
});
