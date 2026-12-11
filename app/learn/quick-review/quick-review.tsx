'use client';
import Link from 'next/link';
import { useState } from 'react';
import type { QuickReviewItem } from '@/lib/quick-review';
import { saveDueWord } from './actions';

export function QuickReview({ items, lessonTitle, backHref }: {
  items: QuickReviewItem[]; lessonTitle: string; backHref: string;
}) {
  const [round] = useState(items);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [correct, setCorrect] = useState(0);
  const item = round[index];
  async function check() {
    if (choice === null || saving || checked) return;
    setSaving(true); setError('');
    try {
      if (item.dueAt && !await saveDueWord(item.id, item.dueAt, item.choices[choice])) throw new Error();
      if (choice === item.answer) setCorrect(count => count + 1);
      setChecked(true);
    } catch { setError('Your answer could not be saved. Try checking it again.'); }
    finally { setSaving(false); }
  }
  if (!item) return <div aria-live="polite"><h2>Review complete</h2><p>{correct} of {round.length} correct.</p>
    <Link className="practice-primary" prefetch={false} href={backHref}>Back to learning</Link></div>;
  return <>
    <p className="practice-meta" aria-live="polite">{item.kind} · {index + 1} of {round.length}</p>
    {item.kind === 'Grammar' && <p>{lessonTitle}</p>}
    <h2>{item.prompt}</h2><p lang="zh-Hans">{item.sentence}</p>
    <div className="practice-options">{item.choices.map((text, i) =>
      <button key={i} className="practice-option" disabled={checked || saving} aria-pressed={choice === i} onClick={() => setChoice(i)}>{text}</button>)}</div>
    {error && <p role="alert">{error}</p>}
    {checked ? <><p role="status"><strong>{choice === item.answer ? 'Correct.' : 'Review this answer.'}</strong> {item.explanation}</p>
      <button className="practice-primary" onClick={() => { setIndex(index + 1); setChecked(false); setChoice(null); }}>{index === round.length - 1 ? 'Finish review' : 'Next question'}</button></>
      : <button className="practice-primary" onClick={check} disabled={saving || choice === null}>{saving ? 'Saving…' : 'Check answer'}</button>}
  </>;
}
