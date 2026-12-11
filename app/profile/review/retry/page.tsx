import { redirect } from 'next/navigation';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { loadRetrySet } from '@/lib/completed-exam-practice';
import { PracticePage } from '@/components/study/PracticePage';
import { RetrySession } from './retry-session';

export const metadata = { title: 'Retry my mistakes' };
export const dynamic = 'force-dynamic';

export default async function RetryPage({ searchParams }: { searchParams: Promise<{ attempt?: string | string[] }> }) {
  const raw = (await searchParams).attempt;
  const attempt = typeof raw === 'string' && raw.length <= 160 ? raw : undefined;
  const userId = await getLearningProgressUserId();
  if (!userId) redirect('/sign-in?redirect_url=' + encodeURIComponent('/profile/review/retry' + (attempt ? '?attempt=' + encodeURIComponent(attempt) : '')));
  const items = await loadRetrySet(userId, attempt);
  return <PracticePage title="Retry my mistakes" backHref="/profile/review" backLabel="Review queue">
    <RetrySession key={attempt ?? 'all'} items={items} scoped={Boolean(attempt)} />
  </PracticePage>;
}
