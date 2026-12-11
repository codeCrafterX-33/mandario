"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CourseSaveQueue } from '@/lib/course-save-queue';
import { CourseWordOutbox, isCourseWordWrite, type CourseWordWrite } from '@/lib/course-word-outbox';

class WordBankFullError extends Error {}
type SaveState = 'idle' | 'saving' | 'saved' | 'error';

async function writeProgress(payload: unknown, userId?: string | null) {
  const response = await fetch('/api/learn/progress', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(userId && payload && typeof payload === 'object'
      ? { ...payload, expectedUserId: userId } : payload),
    keepalive: true,
  });
  if (!response.ok) {
    if (response.status===409) {
      const body=await response.json().catch(()=>null);
      if(body?.code==='WORD_BANK_FULL') throw new WordBankFullError();
    }
    throw new Error('Save failed');
  }
}

export function useCourseSave(userId?: string | null) {
  const [progressState, setProgressState] = useState<SaveState>('idle');
  const [wordState, setWordState] = useState<SaveState>('idle');
  const [wordSaveError,setWordSaveError]=useState("");
  const [wordStorageError, setWordStorageError] = useState(false);
  const queue = useMemo(() => new CourseSaveQueue(payload => writeProgress(payload, userId), setProgressState), [userId]);
  const outbox = useMemo(() => userId ? new CourseWordOutbox(userId, () => window.localStorage) : null, [userId]);
  const pendingWords = useCallback(() => outbox?.pending() ?? [], [outbox]);
  const flushWords = useCallback(() => {
    if (!outbox || !outbox.pending().length) return;
    setWordState('saving');
    const exclusive = typeof navigator !== 'undefined' && navigator.locks
      ? async (task: () => Promise<void>) => { await navigator.locks.request(`mandario:word-outbox:${userId}`, task); }
      : undefined;
    void outbox.flush((write: CourseWordWrite) => writeProgress(write, userId), exclusive)
      .then(() => {setWordState('saved');setWordSaveError("");}, (error) => {
        setWordState('error');
        setWordSaveError(error instanceof WordBankFullError ? 'Your Word Bank is full. Remove a word to save another.' : '');
      })
      .finally(() => setWordStorageError(outbox.hasUndurableWrites()));
  }, [outbox, userId]);
  const saveState: SaveState = progressState === 'error' || wordState === 'error' ? 'error'
    : progressState === 'saving' || wordState === 'saving' ? 'saving'
      : progressState === 'saved' || wordState === 'saved' ? 'saved' : 'idle';
  const retrySave = useCallback(() => {
    void queue.retry();
    flushWords();
  }, [queue, flushWords]);
  useEffect(() => {
    void Promise.resolve().then(retrySave);
    window.addEventListener('online', retrySave);
    return () => window.removeEventListener('online', retrySave);
  }, [retrySave]);
  useEffect(() => {
    if (saveState !== 'saving' && saveState !== 'error') return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveState]);
  const save = useCallback((payload: unknown) => {
    if (!isCourseWordWrite(payload)) {
      queue.enqueue(payload);
    } else if (outbox) {
      outbox.enqueue(payload);
      setWordStorageError(outbox.hasUndurableWrites());
      flushWords();
    } else if (userId === undefined) {
      // Legacy callers without an account scope retain their original save behavior.
      queue.enqueue(payload);
    }
  }, [queue, outbox, flushWords, userId]);
  return { saveState, save, retrySave, pendingWords, wordStorageError, wordSaveError };
}
