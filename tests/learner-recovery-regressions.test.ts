import assert from 'node:assert/strict';
import { test } from 'node:test';
import path from 'node:path';
import esmock from 'esmock';
import * as React from 'react';
import { courseTracks } from '../lib/chinese-course';
import { listeningEpisodes } from '../lib/listening-curriculum';
import { listeningContentVersion } from '../lib/listening-progress';

const root = process.cwd();
function harness() {
  const slots: unknown[] = [];
  let cursor = 0;
  const effects: Array<() => void> = [];
  const hooks = {
    useState<T>(initial:T | (()=>T)) {
      const n=cursor++;
      if (!(n in slots)) slots[n] = typeof initial === 'function' ? (initial as ()=>T)() : initial;
      return [slots[n],(v:T|((s:T)=>T))=>{slots[n]=typeof v==='function'?(v as (s:T)=>T)(slots[n] as T):v}];
    },
    useRef<T>(initial:T) { const n=cursor++; return slots[n] ??= {current:initial}; },
    useEffect(effect:()=>void,deps?:unknown[]) {
      const n=cursor++, prev=slots[n] as unknown[] | undefined;
      if (!prev || !deps || deps.length!==prev.length || deps.some((x,i)=>x!==prev[i])) { slots[n]=deps; effects.push(effect); }
    },
  };
  return { hooks, render<T>(fn:()=>T) { cursor=0; const result=fn(); effects.splice(0).forEach(effect=>effect()); return result; } };
}
type Props = {children?:React.ReactNode; disabled?:boolean; onClick?:()=>void; href?:string; draft?:string; session?:{phase:string;deadlineMs?:number}; onDraftChange?:(value:string)=>void; onSessionChange?:(session:{phase:string;deadlineMs?:number})=>void};
function nodes(t:React.ReactNode): React.ReactElement<Props>[] {return Array.isArray(t)?t.flatMap(nodes):React.isValidElement<Props>(t)?[t,...nodes(t.props.children)]:[];}
function textOf(t:React.ReactNode):string{return Array.isArray(t)?t.map(textOf).join(''):React.isValidElement<Props>(t)?textOf(t.props.children):typeof t==='string'||typeof t==='number'?String(t):'';}
function globals(values:Record<string,unknown>) {const old=Object.fromEntries(Object.keys(values).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])); Object.assign(globalThis,values);return ()=>{for(const [k,v] of Object.entries(old)){if(v)Object.defineProperty(globalThis,k,v);else Reflect.deleteProperty(globalThis,k);}};}
function memory(){const data=new Map<string,string>();return {getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)},removeItem:(k:string)=>{data.delete(k)}};}

test('timed writing keeps the original deadlines even while the page was closed', async () => {
  const { readWritingDraft, writingDraftKey } = await import('../lib/lesson-writing-draft');
  const raw=JSON.stringify({text:'一段未完成的作文',session:{phase:'read',deadlineMs:10_000}});
  assert.deepEqual(readWritingDraft(raw,{readingSeconds:10,writingSeconds:35},20_000),{text:'一段未完成的作文',session:{phase:'write',deadlineMs:45_000}});
  assert.deepEqual(readWritingDraft(raw,{readingSeconds:10,writingSeconds:35},45_500),{text:'一段未完成的作文',session:{phase:'review'}});
  assert.notEqual(writingDraftKey(null,'lesson','write'), writingDraftKey('guest','lesson','write'));
});

test('writing input and deadline survive a remount and never appear for a different learner or activity', async () => {
  const storage=memory(), restore=globals({React,sessionStorage:storage,window:new EventTarget()});
  try {
    const task=courseTracks['hsk-6'].lessons.at(-1)!.writing!;
    async function mount(userId:string, activityId='writing') {
      const h=harness(), Probe=()=>null;
      const { LessonWritingActivity }=await esmock.strict(path.join(root,'components/learn/steps/LessonWritingActivity.tsx'),{react:h.hooks,[path.join(root,'components/learn/steps/WritingPractice.tsx')]:{WritingPractice:Probe}});
      const render=()=>h.render(()=>LessonWritingActivity({userId,lessonSlug:'final',activityId,task}));
      render();return ()=>nodes(render()).find(x=>x.type===Probe)?.props;
    }
    const deadline=Date.now()+35*60_000;
    const a=await mount('learner-a'); a()!.onSessionChange!({phase:'write',deadlineMs:deadline}); a()!.onDraftChange!('我学了中文。');
    const reopened=(await mount('learner-a'))()!;
    assert.equal(reopened.draft,'我学了中文。'); assert.deepEqual(reopened.session,{phase:'write',deadlineMs:deadline});
    assert.equal((await mount('learner-b'))()!.draft,''); assert.equal((await mount('learner-a','rewrite'))()!.draft,'');
  } finally {restore();}
});

test('a completed challenge without a matching deck goes to its own word activity, never the entire level', async () => {
  const restore=globals({React});
  try {
    const h=harness(); const {Challenge}=await esmock.strict(path.join(root,'components/learn/steps/Challenge.tsx'),{react:h.hooks,[path.join(root,'components/mascot/LaoshiMascot.tsx')]:{LaoshiMascot:()=>null},[path.join(root,'components/learn/steps/shared.tsx')]:{RubyText:()=>null}});
    const lesson={...courseTracks['hsk-1'].lessons[0],slug:'new-lesson',number:13}; lesson.questions=lesson.questions.slice(0,1);
    let opened=0;const props={lesson, nextLesson:null, onPass:()=>{},vocabularyDeckReady:false,onOpenWordPocket:()=>{opened++}};
    const render=()=>h.render(()=>Challenge(props));
    const options=nodes(render()).filter(n=>n.type==='button');
    options[lesson.questions[0].answer].props.onClick!();
    nodes(render()).find(n=>textOf(n.props.children)==='Collect your mission stamp')!.props.onClick!();
    const done=nodes(render());
    assert.equal(done.some(n=>n.props.href?.startsWith('/vocabulary')),false);
    done.find(n=>n.type==='button' && /lesson’s words/.test(textOf(n.props.children)))!.props.onClick!(); assert.equal(opened,1);
  } finally {restore();}
});

test('an unconfirmed listening completion survives another-attempt clicks until acknowledged; guests can repeat', async ()=>{
  const episode=listeningEpisodes[0], contentVersion=listeningContentVersion(episode);
  const storage=memory(), events=new EventTarget();
  let mode:'offline'|'unconfirmed'|'ack'='offline';
  const restore=globals({React,sessionStorage:storage,window:events,document:new EventTarget(),fetch:async (_:string, options:{body:string})=>{
    if(mode==='offline') throw new Error('offline');
    return {ok:true,json:async()=>mode==='ack'?{saved:true,attempt:{id:JSON.parse(options.body).attemptId}}:{}};
  }});
  try {
    for(const canSave of [true,false]) {
      const h=harness(), {ListeningPractice}=await esmock.strict(path.join(root,'app/learn/hsk/listening/practice.tsx'),{
        react:{...h.hooks, lazy:React.lazy, Suspense:React.Suspense},[path.join(root,'components/ui/SelectField.tsx')]:{SelectField:()=>null},[path.join(root,'components/mascot/LaoshiMessage.tsx')]:{LaoshiMessage:()=>null},[path.join(root,'app/learn/hsk/listening/transcript.tsx')]:{TranscriptLine:()=>null,WordInspector:()=>null},[path.join(root,'app/learn/hsk/listening/speaking-studio.tsx')]:{SpeakingStudio:()=>null},[path.join(root,'components/mascot/laoshi-toast-bus.ts')]:{showLaoshiToast(){}},
      });
      const props={episode,initialAttempt:{id:'11111111-1111-4111-8111-111111111111', firstAnswers:episode.questions.map(q=>q.answer), nextQuestion:episode.questions.length, measurementVersion:1,independentScore:1,listeningMeta:null,assistanceMeta:null,speakingMeta:null},canSave,contentVersion,words:[],previouslyPractised:false,recoveryScope:canSave?'a':'guest',audioUrl:'audio',lineAudioUrls:[]};
      function button(label:string) {return nodes(h.render(()=>ListeningPractice(props))).find(n=>n.type==='button' && textOf(n.props.children)===label);}
      button('Start another listening attempt'); // mount
      // Opening review/speaking persists participation for the completed attempt.
      button('Speaking Studio')!.props.onClick!(); await new Promise(r=>setImmediate(r));
      const repeat=button('Start another listening attempt')!;
      const key=JSON.stringify(['mandario:listening:v1',props.recoveryScope,episode.id,contentVersion,'audio']);
      assert.equal(Boolean(repeat.props.disabled),canSave);
      repeat.props.onClick!();
      const backup=JSON.parse(storage.getItem(key)!);
      assert.equal(backup.submission.firstAnswers.length,canSave?episode.questions.length:0);
      if(canSave) {
        assert.equal(backup.pending,true);
        mode='unconfirmed'; button('Retry save')!.props.onClick!(); await new Promise(r=>setImmediate(r));
        assert.equal(button('Start another listening attempt')!.props.disabled,true);
        mode='ack'; button('Retry save')!.props.onClick!(); await new Promise(r=>setImmediate(r));
        const acknowledged=button('Start another listening attempt')!;
        assert.equal(acknowledged.props.disabled,false); acknowledged.props.onClick!();
        assert.equal(JSON.parse(storage.getItem(key)!).submission.firstAnswers.length,0);
      }
    }
  }finally{restore();}
});
