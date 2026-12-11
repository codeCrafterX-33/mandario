import Link from 'next/link';
import type { StudyAction } from '@/lib/study-next-action';

export function ContinueLearning({ nextAction, dark = false, track }: { nextAction: StudyAction; dark?: boolean; track?: string }) {
  return <aside className={`learn-resume${dark ? ' learn-resume-dark' : ''}`} aria-labelledby="continue-learning">
    <div>
      <p className="learn-resume-label" id="continue-learning">Continue Learning</p>
      <h2>{nextAction.title}</h2>
      <p>{nextAction.detail}</p>
      <Link className="learn-quick-review" href={track ? `/learn/quick-review?track=${track}` : '/learn/quick-review'} prefetch={false}>Five-minute review</Link>
    </div>
    <Link href={nextAction.href} prefetch={false}>{nextAction.action} →</Link>
  </aside>;
}
