import { auth } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/env-flags";
import { notFound } from 'next/navigation';
import { allCourseLessons } from '@/lib/chinese-course';
import { getPublishedLessonAndNext } from '@/lib/published-course-reader';
import { LessonStudio } from '@/components/learn/LessonStudio';
import { characterLabCatalogue } from '@/lib/character-lab-corpus';
import { getHskUnitCheckpointForLesson } from '@/lib/hsk-unit-checkpoints';
import '@/components/learn/learn.css';

// Bundled routes seed the build; a newly published slug must also work without a deploy.
export const dynamicParams = true;

export function generateStaticParams() {
  return allCourseLessons.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const lesson = (await getPublishedLessonAndNext((await params).slug))?.lesson;
  return {
    title: lesson ? `${lesson.title} · Learn Chinese` : 'Lesson not found',
  };
}

export default async function LessonPage({
  params, searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams?: Promise<{ activity?: string }>;
}) {
  const userId = isClerkConfigured() ? (await auth()).userId : null;
  const activity = (await searchParams)?.activity;
  const published = await getPublishedLessonAndNext((await params).slug);
  if (!published) notFound();
  const {lesson, nextLesson, vocabularyDeckReady} = published;
  const hasCharacterLabSet = characterLabCatalogue.some(entry => entry.lessonSlugs.includes(lesson.slug));
  const checkpoint = getHskUnitCheckpointForLesson(lesson.trackId, lesson.number);
  const unitCheckpoint = checkpoint ? { slug: checkpoint.slug, unitNumber: checkpoint.unitNumber } : null;
  return (
    <div className="learn-page">
      <LessonStudio key={`${userId}:${lesson.slug}:${activity ?? ""}`} userId={userId} lesson={lesson} nextLesson={nextLesson} vocabularyDeckReady={vocabularyDeckReady} hasCharacterLabSet={hasCharacterLabSet} unitCheckpoint={unitCheckpoint} initialActivity={activity} />
    </div>
  );
}
