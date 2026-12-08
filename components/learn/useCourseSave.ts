"use client";

import { useEffect, useRef, useState } from 'react';
import { CourseSaveQueue } from '@/lib/course-save-queue';

export function useCourseSave() {
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const queue = useRef<CourseSaveQueue | null>(null);
  if (!queue.current) queue.current = new CourseSaveQueue(async payload => {
    const response = await fetch('/api/learn/progress', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload), keepalive: true,
    });
    if (!response.ok) throw new Error('Save failed');
  }, setSaveState);
  useEffect(() => {
    const retry = () => { void queue.current?.retry(); };
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, []);
  useEffect(() => {
    if (saveState !== 'saving' && saveState !== 'error') return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saveState]);
  return { saveState, save: (payload: unknown) => queue.current!.enqueue(payload), retrySave: () => { void queue.current!.retry(); } };
}
