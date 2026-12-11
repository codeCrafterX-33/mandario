'use client';

import {useEffect, useRef, useState} from 'react';
import type {LessonWritingTask} from '@/lib/chinese-course-types';
import {activeWritingKey, readWritingDraft, writingDraftKey, type WritingDraft} from '@/lib/lesson-writing-draft';
import {WritingPractice} from './WritingPractice';

// The parent keys this activity by the full owner/lesson/step identity.
export function LessonWritingActivity({userId,lessonSlug,activityId,task,onEngage}:{
  userId:string|null; lessonSlug:string; activityId:string; task:LessonWritingTask; onEngage?:()=>void;
}) {
  const key=writingDraftKey(userId,lessonSlug,activityId);
  const [draft,setDraft]=useState<WritingDraft|null>(null);
  const latest=useRef<WritingDraft|null>(null);
  const [storageError,setStorageError]=useState(false);
  useEffect(()=>{
    let raw:string|null=null;
    try { raw=sessionStorage.getItem(key); } catch { setStorageError(true); }
    latest.current=readWritingDraft(raw,task.timeLimits);
    setDraft(latest.current);
  },[key,task.timeLimits]);
  useEffect(()=>{
    if (!storageError || !draft || (!draft.text && !draft.session)) return;
    const guard=(e:BeforeUnloadEvent)=>{ e.preventDefault(); e.returnValue=''; };
    window.addEventListener('beforeunload',guard);
    return ()=>window.removeEventListener('beforeunload',guard);
  },[storageError,draft]);

  function save(part:Partial<WritingDraft>) {
    if (!latest.current) return;
    onEngage?.();
    const next={...latest.current,...part};
    latest.current=next;
    setDraft(next);
    // Save in the input handler: navigation can occur before another render/effect.
    try {
      if (next.text || next.session) sessionStorage.setItem(key,JSON.stringify(next));
      else sessionStorage.removeItem(key);
      // A learner may have reached writing automatically as the next unfinished step.
      sessionStorage.setItem(activeWritingKey(userId,lessonSlug),activityId);
      setStorageError(false);
    } catch { setStorageError(true); }
  }
  if (!draft) return null;
  return <>
    {storageError && <p role="alert">Draft recovery is unavailable. Copy your response before leaving this activity.</p>}
    <WritingPractice task={task} draft={draft.text} session={draft.session}
      onDraftChange={text=>save({text})} onSessionChange={session=>save({session})}/>
    {(draft.session?.phase==='review' || draft.text) && <button type="button" className="learn-secondary-btn" onClick={()=>{
      if (window.confirm('Clear your writing response and start again?')) save({text:'',session:null});
    }}>Start a new response</button>}
  </>;
}
