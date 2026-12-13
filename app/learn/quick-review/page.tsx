import { Suspense } from 'react';
import { WebScreenSkeleton } from '@/components/ui/WebScreenSkeleton';
import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { getPublishedCourseCatalog } from '@/lib/published-course-reader';
import { getCourseVocabularyGlosses } from '@/lib/course-vocabulary';
import { prismadb } from '@/lib/prismadb';
import { quickReviewItems, quickReviewTracks, recentReviewLesson } from '@/lib/quick-review';
import { PracticePage } from '@/components/study/PracticePage';
import { QuickReview } from './quick-review';

export const metadata = { title: 'Five-minute review' };
export const dynamic = 'force-dynamic';

export default async function QuickReviewPage({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  const tracks = quickReviewTracks(track);
  const backHref = tracks ? `/learn?track=${track}` : '/learn';
  const userId = await getLearningProgressUserId();
  const review = prepareReview(userId, tracks, backHref);
  return <PracticePage title="Five-minute review" backHref={backHref} backLabel="Course library">
    {userId ? (
      <Suspense key={backHref} fallback={<WebScreenSkeleton variant="practice" label="Preparing your review…" />}>
        {review}
      </Suspense>
    ) : await review}
  </PracticePage>;
}

async function prepareReview(userId: string | null, tracks: ReturnType<typeof quickReviewTracks>, backHref: string) {
  const catalog = await getPublishedCourseCatalog(tracks?.length === 1 ? tracks[0] : undefined);
  const now = new Date();
  const [dueRows, recentLessons] = userId ? await Promise.all([
    prismadb.vocabularyProgress.findMany({
      where: { userId, nextReviewAt: { lte: now }, vocabulary: { archivedAt: null, ...(tracks && { trackId: { in: tracks } }) } },
      orderBy: [{ nextReviewAt: 'asc' }, { vocabularyId: 'asc' }], take: 3,
      select: { nextReviewAt: true, vocabulary: { select: { id: true, hanzi: true, english: true, hskLevel: true, lessonSlug: true } } },
    }),
    prismadb.courseLessonProgress.findMany({
      where: { userId, lessonSlug: { in: catalog.lessons.filter(l => !tracks || tracks.includes(l.trackId ?? 'elementary-1')).map(l => l.slug) } },
      orderBy: [{ updatedAt: 'desc' }, { lessonSlug: 'asc' }], select: { lessonSlug: true, completedSteps: true },
    }),
  ]) : [[], []];
  const glosses = getCourseVocabularyGlosses();
  const due = dueRows.flatMap(({ vocabulary, nextReviewAt }) => nextReviewAt ? [{
    ...vocabulary, english: glosses.get(vocabulary.id) ?? vocabulary.english, dueAt: nextReviewAt.toISOString(),
  }] : []);
  const lesson = recentReviewLesson(recentLessons, catalog.findLesson) ?? catalog.findLesson(due[0]?.lessonSlug ?? '') ?? catalog.tracks[tracks?.[0] ?? 'elementary-1'].lessons[0];
  const items = lesson ? quickReviewItems(lesson, due, Math.floor(now.getTime() / 86400000)) : [];
  return <QuickReview key={`${userId ?? 'starter'}:${backHref}`} items={items} lessonTitle={lesson?.title ?? 'Quick review'} backHref={backHref} />;
}
