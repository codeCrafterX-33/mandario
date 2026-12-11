'use client';
import Link from 'next/link';
import { useState } from 'react';
import { QuestionBody } from '@/components/exam/QuestionBody';
import { QuestionMaterialImage } from '@/components/exam/QuestionMaterialImage';
import { QuestionOptionText } from '@/components/exam/QuestionOptionText';
import { AudioPromptPlayer } from '@/components/exam/AudioPromptPlayer';
import type { RetryQuestion } from '@/lib/exam-review-practice';
import { submitRetry } from '../actions';

export function RetrySession({ items, scoped }: { items: RetryQuestion[]; scoped: boolean }) {
  // Keep this set stable if a server action refreshes the list of due questions.
  const [round] = useState(items);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState<string | number | null>(null);
  const [feedback, setFeedback] = useState<Awaited<ReturnType<typeof submitRetry>>>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [solved, setSolved] = useState(0);
  const q = round[index];
  async function check() {
    if (answer === null || pending || feedback) return;
    setPending(true); setError('');
    try {
      const outcome = await submitRetry(q.attemptId, q.databaseId, answer, q.dueAt);
      if (!outcome) throw new Error();
      setFeedback(outcome);
      if (outcome.correct) setSolved(count => count + 1);
    } catch { setError('We couldn’t save your retry. Your answer is still here. Try again.'); }
    finally { setPending(false); }
  }
  if (round.length === 0) return <><h2>You’re caught up</h2>
    <p>{scoped ? 'You have no questions due for a retry from this exam.' : 'Missed or flagged questions from your completed exams will appear here when they’re ready to retry.'}</p>
    <Link className="practice-link" href={scoped ? '/profile/review/retry' : '/hsk-exams'}>{scoped ? 'Practise across all exams' : 'Browse mock exams'}</Link></>;
  if (!q) return <div aria-live="polite"><h2>Retry complete</h2><p>{solved} of {round.length} cleared.</p>
    {solved < round.length && <p>Your missed questions will be ready again in three days.</p>}
    <Link className="practice-primary" href="/profile/review">Back to review queue</Link></div>;
  const p = q.presentation;
  const disabled = pending || Boolean(feedback);
  return <div key={q.attemptId + q.databaseId}>
    <p className="practice-meta" aria-live="polite">{index + 1} of {round.length} · {q.examTitle} · Q{q.id}</p>
    <h2>{q.question}</h2>
    {p?.part && <p>{p.part}</p>}
    {p?.body && <QuestionBody presentation={p} />}
    {q.pinyin && <p lang="zh-Latn">{q.pinyin}</p>}
    {q.section === 'LISTENING' && (q.paperAudio && !q.audioUrl
      ? <><p>Paper recording · Listen for question {q.id}.</p><audio aria-label="Exam listening recording" src={q.paperAudio} controls preload="none" /></>
      : <AudioPromptPlayer audioUrl={q.audioUrl} speechText={q.question} />)}
    {[...(p?.imageUrl ? [p.imageUrl] : []), ...(p?.imageUrls ?? [])].map(url =>
      <QuestionMaterialImage key={url} src={url} alt={`Question ${q.id} material`} />)}
    {p?.responseMode === 'TEXT_EXACT' ? <label>Enter your answer
      <input className="practice-answer" maxLength={500} disabled={disabled} value={answer ?? ''} onChange={e => setAnswer(e.target.value)} /></label>
      : <div className="practice-options">{q.options.map((text, i) =>
        <button key={i} className="practice-option" disabled={disabled} aria-pressed={answer === i} onClick={() => setAnswer(i)}>
          {String.fromCharCode(65 + i)}. {p?.optionImages?.[i]
            ? <QuestionMaterialImage src={p.optionImages[i]} alt={text} />
            : <QuestionOptionText text={text} pinyin={p?.optionPinyin?.[i]} segments={p?.optionRuby?.[i]} />}
        </button>)}</div>}
    {error && <p role="alert">{error}</p>}
    {feedback ? <><div role="status"><p><strong>{feedback.correct ? 'Cleared from your retries.' : 'Try this again in three days.'}</strong></p>
      <p>Correct answer · {feedback.correctAnswer}</p><p>{feedback.explanation}</p></div>
      <button className="practice-primary" onClick={() => { setIndex(index + 1); setAnswer(null); setFeedback(null); }}>{index + 1 === round.length ? 'Finish retry' : 'Next question'}</button></>
      : <button className="practice-primary" disabled={pending || answer === null || (typeof answer === 'string' && !answer.trim())} onClick={check}>{pending ? 'Saving…' : 'Check answer'}</button>}
  </div>;
}
