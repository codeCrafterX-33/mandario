"use client";
import { useCallback,useEffect,useMemo,useRef,useState } from 'react';
import { VocabularyAnswerQueue } from '@/lib/vocabulary-answer-queue';

export function useVocabularyAnswers(userId:string|null, updateMastery:(id:string,level:number,nextReviewAt?:string|null)=>void) {
  const queue=useMemo(()=>userId ? new VocabularyAnswerQueue(userId,()=>window.localStorage) : null,[userId]);
  const [error,setError]=useState('');
  const active=useRef<VocabularyAnswerQueue|null>(null);
  const retry=useCallback(async()=>{
    if(!queue)return;
    try {
      await queue.flush(async event=>{
        const response=await fetch('/api/vocabulary/progress',{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({expectedUserId:queue.userId,operationId:event.operationId,vocabularyId:event.vocabularyId,correct:event.correct}),keepalive:true});
        if(!response.ok)throw Error(response.status===409 || response.status===401
          ? 'Return to the account where you answered to sync your progress.' : 'Your answers are saved on this device. Reconnect to sync them.');
        const body=await response.json();
        return {operationId:body.operationId,masteryLevel:body.progress?.masteryLevel,nextReviewAt:body.progress?.nextReviewAt};
      },(id,level,nextReviewAt)=>{if(active.current===queue)updateMastery(id,level,nextReviewAt)});
      if(active.current===queue)setError('');
    } catch(e) {
      if(active.current===queue) setError(e instanceof Error && /^(Return to|Your answers)/.test(e.message) ? e.message : 'Your answers couldn’t sync. Check your connection and retry.');
    }
  },[queue,updateMastery]);
  useEffect(()=>{
    active.current=queue;
    if(!queue)return;
    const kick=()=>{void retry()};
    const stored=(e:StorageEvent)=>{if(e.newValue && e.key?.startsWith(queue.prefix))kick()};
    kick(); window.addEventListener('online',kick); window.addEventListener('focus',kick); window.addEventListener('storage',stored);
    return ()=>{active.current=null;window.removeEventListener('online',kick);window.removeEventListener('focus',kick);window.removeEventListener('storage',stored)};
  },[queue,retry]);
  function record(vocabularyId:string,correct:boolean) {
    if(!queue)return false;
    try { queue.enqueue(vocabularyId,correct); }
    catch {setError('This browser couldn’t keep your answer. Enable site storage and answer the card again.');return false;}
    void retry();
    return true;
  }
  return {record,retry,error};
}
