import { getLearningProgressUserId } from '@/lib/clerk-user-sync';
import { allCourseLessons, courseTracks, findChineseLesson, hskTrackIds, isCourseTrackId } from '@/lib/chinese-course';
import { getCourseVocabularyGlosses } from '@/lib/course-vocabulary';
import { prismadb } from '@/lib/prismadb';
import { quickReviewItems, recentReviewLesson } from '@/lib/quick-review';
import { PracticePage } from '@/components/study/PracticePage';
import { QuickReview } from './quick-review';

export const metadata = { title: 'Five-minute review' };
export const dynamic = 'force-dynamic';

export default async function QuickReviewPage({ searchParams }: { searchParams: Promise<{ track?: string }> }) {
  const { track } = await searchParams;
  const tracks = isCourseTrackId(track) ? [track] : track === 'hsk' ? [...hskTrackIds] : undefined;
  const backHref = tracks ? `/learn?track=${track}` : '/learn';
  const userId = await getLearningProgressUserId();
  const now = new Date();
  const [dueRows, recentLessons] = userId ? await Promise.all([
    prismadb.vocabularyProgress.findMany({
      where: { userId, nextReviewAt: { lte: now }, ...(tracks && { vocabulary: { trackId: { in: tracks } } }) },
      orderBy: [{ nextReviewAt: 'asc' }, { vocabularyId: 'asc' }], take: 3,
      select: { nextReviewAt: true, vocabulary: { select: { id: true, hanzi: true, english: true, hskLevel: true, lessonSlug: true } } },
    }),
    prismadb.courseLessonProgress.findMany({
      where: { userId, lessonSlug: { in: allCourseLessons.filter(l => !tracks || tracks.includes(l.trackId ?? 'elementary-1')).map(l => l.slug) } },
      orderBy: [{ updatedAt: 'desc' }, { lessonSlug: 'asc' }], select: { lessonSlug: true, completedSteps: true },
    }),
  ]) : [[], []];
  const glosses = getCourseVocabularyGlosses();
  const due = dueRows.flatMap(({ vocabulary, nextReviewAt }) => nextReviewAt ? [{
    ...vocabulary, english: glosses.get(vocabulary.id) ?? vocabulary.english, dueAt: nextReviewAt.toISOString(),
  }] : []);
  const lesson = recentReviewLesson(recentLessons) ?? findChineseLesson(due[0]?.lessonSlug ?? '') ?? courseTracks[tracks?.[0] ?? 'hsk-1'].lessons[0];
  const items = quickReviewItems(lesson, due, Math.floor(now.getTime() / 86400000));
  return <PracticePage title="Five-minute review" backHref={backHref} backLabel="Course library">
    <QuickReview key={`${userId ?? 'starter'}:${backHref}`} items={items} lessonTitle={lesson.title} backHref={backHref} />
  </PracticePage>;
}
