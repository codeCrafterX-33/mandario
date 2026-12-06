'use client';

import { useActionState, useCallback, useEffect, useRef, useState } from 'react';
import { LaoshiMessage } from '@/components/mascot/LaoshiMessage';
import { saveLearningGoal } from '@/app/profile/goal/actions';

type GoalFormProps = {
  tracks: { id: string; title: string }[];
  trackId: string;
  targetDate: string;
  hasGoal: boolean;
};

export async function submitLearningGoal(
  previous: Parameters<typeof saveLearningGoal>[0], form: FormData,
) {
  try {
    return await saveLearningGoal(previous, form);
  } catch {
    return {
      ok: false,
      message: 'We couldn’t confirm your goal was saved. Check your connection and try again.',
    };
  }
}

function GoalFields({ tracks, trackId, targetDate, onSaved }: Omit<GoalFormProps, 'hasGoal'> & { onSaved: () => void }) {
  const [selectedTrack, setSelectedTrack] = useState(trackId);
  const [selectedDate, setSelectedDate] = useState(targetDate);
  const [state, action, pending] = useActionState(submitLearningGoal, { message: '', ok: false });

  useEffect(() => {
    if (state.ok) onSaved();
  }, [state.ok, onSaved]);

  return (
    <form action={action} className="mt-6 grid gap-5">
      <label className="grid gap-2 text-sm font-semibold">
        Course to complete
        <select name="trackId" value={selectedTrack} onChange={event => setSelectedTrack(event.target.value)}
          disabled={pending} className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3">
          {tracks.map(track => <option key={track.id} value={track.id}>{track.title}</option>)}
        </select>
      </label>
      <label className="grid gap-2 text-sm font-semibold">
        Target date (optional)
        <input type="date" name="targetDate" value={selectedDate} onChange={event => setSelectedDate(event.target.value)}
          disabled={pending}
          className="min-h-11 rounded-xl border border-zinc-300 bg-white px-3" />
      </label>
      {state.message && !state.ok && <p className="text-sm text-red-700" role="alert">{state.message}</p>}
      <button disabled={pending} className="rounded-full bg-jade-700 px-5 py-3 text-sm font-bold text-white disabled:opacity-60">
        {pending ? 'Saving…' : 'Save goal'}
      </button>
    </form>
  );
}

export function LearningGoalForm({ tracks, trackId, targetDate, hasGoal }: GoalFormProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (open && !dialog.current?.open) dialog.current?.showModal();
  }, [open]);

  const onSaved = useCallback(() => {
    setSaved(true);
    dialog.current?.close();
  }, []);

  return (
    <div className="mt-4">
      <button ref={trigger} type="button" onClick={() => { setSaved(false); setOpen(true); }}
        className="rounded-full border border-jade-700 bg-white px-5 py-2.5 text-sm font-bold text-jade-800 hover:bg-jade-50">
        {hasGoal ? 'Edit goal' : 'Create a goal'}
      </button>
      <div className="mt-2 flex items-center gap-3" role="status">
        {saved && <LaoshiMessage mood="clap">Your goal is saved. Let’s take it one lesson at a time.</LaoshiMessage>}
      </div>
      <dialog ref={dialog} aria-labelledby="goal-dialog-title"
        onClose={() => { setOpen(false); trigger.current?.focus(); }}
        className="m-auto max-h-[90svh] w-[calc(100%_-_2rem)] max-w-md overflow-y-auto rounded-3xl bg-paper p-6 text-ink shadow-2xl backdrop:bg-black/60 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id="goal-dialog-title" className="text-2xl font-bold">{hasGoal ? 'Edit your learning goal' : 'Create a learning goal'}</h2>
          <button type="button" aria-label="Close goal dialog" onClick={() => dialog.current?.close()}
            className="min-h-11 min-w-11 rounded-full border border-zinc-300 text-xl">×</button>
        </div>
        <LaoshiMessage>Choose a course you’d like to finish. Add a date if you have one in mind. Each completed lesson brings you closer.</LaoshiMessage>
        {open && <GoalFields tracks={tracks} trackId={trackId} targetDate={targetDate} onSaved={onSaved} />}
      </dialog>
    </div>
  );
}
