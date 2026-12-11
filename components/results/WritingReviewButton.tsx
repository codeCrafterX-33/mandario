'use client';
import { useState } from 'react';
import { markWritingReviewed } from '@/app/profile/review/actions';

export function WritingReviewButton({ attemptId, questionId, reviewed }: { attemptId: string; questionId: string; reviewed: boolean }) {
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  if (saved || reviewed) return <p role="status" className="font-semibold text-emerald-800">Writing response reviewed</p>;
  return <><button className="min-h-11 font-bold text-emerald-900 underline" disabled={busy} onClick={async () => {
    setBusy(true); setError(false);
    try {
      if (!await markWritingReviewed(attemptId, questionId)) throw new Error();
      setSaved(true);
    } catch { setError(true); } finally { setBusy(false); }
  }}>{busy ? 'Saving…' : 'Mark writing as reviewed'}</button>
    {error && <p role="alert">We couldn’t save your review. Please try again.</p>}</>;
}
