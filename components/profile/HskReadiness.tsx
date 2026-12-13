import { Suspense } from 'react';
import { WebScreenSkeleton } from '@/components/ui/WebScreenSkeleton';
import Link from 'next/link';
import { courseTracks, hskTrackIds } from '@/lib/chinese-course';
import { completedExamPractice } from '@/lib/completed-exam-practice';
import { hskReadiness } from '@/lib/hsk-readiness';
import { prismadb } from '@/lib/prismadb';

export function HskReadiness({ userId, selectedLevel }: { userId: string; selectedLevel: number | null }) {
  const level = selectedLevel === null ? latestLevel(userId) : Promise.resolve(selectedLevel);
  return <section id="hsk-readiness" aria-labelledby="readiness-title" className="my-8 scroll-mt-24 rounded-2xl border border-[#d8cfbb] bg-[#fffdf7] p-5 sm:p-7">
    <h2 id="readiness-title" className="font-serif text-3xl">HSK readiness by skill</h2>
    <Suspense fallback={<LevelLinks level={selectedLevel} />}>
      <CurrentLevelLinks level={level} />
    </Suspense>
    <Suspense key={selectedLevel ?? 'latest'} fallback={<WebScreenSkeleton variant="summary" label="Loading HSK readiness" />}>
      <SkillReport userId={userId} level={level} />
    </Suspense>
  </section>;
}

async function latestLevel(userId: string) {
  const latest = await prismadb.examAttempt.findFirst({
    where: { userId, status: { not: 'IN_PROGRESS' }, exam: { examType: 'HSK_MOCK', hskLevel: { gte: 1, lte: 6 } } },
    orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }], select: { exam: { select: { hskLevel: true } } },
  });
  return latest?.exam.hskLevel ?? 1;
}

async function CurrentLevelLinks({ level }: { level: Promise<number> }) {
  return <LevelLinks level={await level} />;
}

function LevelLinks({ level }: { level: number | null }) {
  return <nav className="my-3 flex flex-wrap gap-2" aria-label="Readiness level">{hskTrackIds.map((id, i) =>
    <Link key={id} aria-current={i + 1 === level ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${i + 1 === level ? 'bg-emerald-900 text-white' : 'border-stone-300'}`} href={`/profile/progress?level=${i + 1}#hsk-readiness`}>HSK {i + 1}</Link>)}</nav>;
}

async function SkillReport({ userId, level: requestedLevel }: { userId: string; level: Promise<number> }) {
  const level = await requestedLevel;
  const track = hskTrackIds[level - 1];
  const mocks = await completedExamPractice(userId, { exam: { examType: 'HSK_MOCK', hskLevel: level } }, { take: 5 });
  const { skills, writing } = hskReadiness(mocks);
  const lesson = courseTracks[track].lessons[0];
  function activityHref(kinds: string[]) {
    const step = kinds.map(kind => lesson.steps.find(item => item.kind === kind)).find(Boolean);
    return `/learn/${lesson.slug}${step ? `?activity=${step.id}` : ''}`;
  }
  return <>
    {mocks.length === 0 ? <p className="leading-7">Complete an HSK {level} mock to see how you did in each skill. <Link className="font-semibold underline" href={`/hsk-exams/level-${level}`}>Browse HSK {level} mocks</Link></p>
      : <>
        <p className="text-sm text-stone-700">Based on your {mocks.length} most recent completed HSK {level} {mocks.length === 1 ? 'mock' : 'mocks'}.</p>
        <div className="mt-4 grid gap-4 md:grid-cols-3">{skills.map(({ skill, correct, total, history }) => {
          const listening = skill === 'LISTENING';
          return <div key={skill} className="rounded-xl border border-stone-200 p-4">
            <h3 className="text-lg font-bold">{listening ? 'Listening' : 'Reading'}</h3>
            <p className="my-2">{total ? `${Math.round(100 * correct / total)}% · ${correct} of ${total} correct` : 'No questions in these mocks.'}</p>
            {history.length > 0 && <details><summary className="cursor-pointer text-sm">Accuracy by mock</summary><ul>{history.map(point =>
              <li key={point.id}><Link className="text-sm underline" href={`/results/${point.id}`}>{point.title} · {point.percent}%</Link></li>)}</ul></details>}
            <Link className="mt-2 inline-flex min-h-11 items-center font-semibold underline" href={listening ? `/learn/hsk/listening?track=${track}` : activityHref(['dialogue'])}>Practise {listening ? 'listening' : 'reading'}</Link>
          </div>;
        })}
        <div className="rounded-xl border border-stone-200 p-4">
          <h3 className="text-lg font-bold">Writing</h3>
          <p className="my-2">{writing.reviewed + writing.pending + writing.unanswered
            ? `${writing.reviewed} reviewed · ${writing.pending} to review · ${writing.unanswered} left blank`
            : 'These mocks have no writing responses to review.'}</p>
          <Link className="inline-flex min-h-11 items-center font-semibold underline" href={writing.nextWriting ?? activityHref(['writing', 'builder'])}>{writing.nextWriting ? 'Review your next response' : 'Practise writing'}</Link>
        </div></div>
      </>}
  </>;
}
