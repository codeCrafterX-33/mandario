import Link from 'next/link';
import { LaoshiMessage } from '@/components/mascot/LaoshiMessage';
import { courseTrackList } from '@/lib/chinese-course';
import { completedLessonSteps } from '@/lib/chinese-course-progress';
import { prismadb } from '@/lib/prismadb';
import { LearningGoalForm } from './LearningGoalForm';

export async function LearningGoalCard({ userId }: { userId: string }) {
  const [goal, rows] = await Promise.all([
    prismadb.learningGoal.findUnique({ where: { userId } }),
    prismadb.courseLessonProgress.findMany({ where: { userId }, select: { lessonSlug: true, completedSteps: true } }),
  ]);
  const track = courseTrackList.find(track => track.id === goal?.trackId);
  const progress = Object.fromEntries(rows.map(row => [row.lessonSlug, row.completedSteps]));
  const lessons = track?.lessons ?? [];
  const isDone = (lesson: (typeof lessons)[number]) =>
    lesson.steps.length > 0 && completedLessonSteps(lesson, progress).length === lesson.steps.length;
  const completed = lessons.filter(isDone).length;
  const next = lessons.find(lesson => !isDone(lesson));
  return (
    <section className="rounded-3xl border border-jade-200 bg-paper p-5 shadow-sm sm:p-6" aria-labelledby="learning-goal-heading">
      <p className="text-xs font-bold uppercase tracking-widest text-jade-700">Your learning goal</p>
      <h2 id="learning-goal-heading" className="mt-3 text-2xl font-bold">
        {track ? 'Complete ' + track.title : 'Choose your next learning goal'}
      </h2>
      {!track && <LaoshiMessage>Choose a course you’d like to finish. I’ll help you keep track, one lesson at a time.</LaoshiMessage>}
      {track && <>
        <p className="mt-3 text-sm text-zinc-600">{completed} of {lessons.length} lessons completed
          {goal?.targetDate ? ' · Target ' + new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' }).format(goal.targetDate) : ''}</p>
        <progress className="mt-4 h-3 w-full accent-jade-700" value={completed} max={Math.max(1, lessons.length)}
          aria-label={track.title + ' goal progress'} />
        <div className="mt-3 text-sm font-semibold text-jade-700">
          {completed === lessons.length ? <LaoshiMessage mood="clap">You’ve completed your course goal. Ready to choose your next course?</LaoshiMessage> : next &&
            <Link href={'/learn/' + next.slug} prefetch={false}>Continue with {next.title} →</Link>}
        </div>
      </>}
      <LearningGoalForm key={userId} hasGoal={Boolean(track)}
        tracks={courseTrackList.filter(track => track.lessons.length > 0).map(({ id, title }) => ({ id, title }))}
        trackId={goal?.trackId ?? 'hsk-1'} targetDate={goal?.targetDate?.toISOString().slice(0, 10) ?? ''} />
    </section>
  );
}
