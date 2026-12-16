import { auth } from "@clerk/nextjs/server";
import { isClerkConfigured } from "@/lib/env-flags";
import { notFound } from 'next/navigation';
import { allCourseLessons } from '@/lib/chinese-course';
import { getPublishedLessonAndNext } from '@/lib/published-course-reader';
import { LessonStudio } from '@/components/learn/LessonStudio';
import { characterLabLessonIds } from '@/lib/published-character-lab';
import { lessonCharacterDrills } from '@/lib/lesson-character-drills';
import { publishedUnitCheckpoint } from '@/lib/published-unit-checkpoint';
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
  searchParams?: Promise<{ activity?: string; word?: string }>;
}) {
  const userId = isClerkConfigured() ? (await auth()).userId : null;
  const { activity, word } = await searchParams ?? {};
  const published = await getPublishedLessonAndNext((await params).slug);
  if (!published) notFound();
  const {lesson, nextLesson, vocabularyDeckReady} = published;
  const hasCharacterLabSet = characterLabLessonIds(lesson,published.isPublished).length > 0;
  const characterDrills = lessonCharacterDrills(lesson);
  const initialWord = activity && typeof word === "string" && characterDrills.words[word]?.activity === activity ? word : undefined;
  const unitCheckpoint = await publishedUnitCheckpoint(lesson.trackId, lesson.number);
  return (
    <div className="learn-page">
      <LessonStudio key={`${userId}:${lesson.slug}:${activity ?? ""}:${initialWord ?? ""}`}
        userId={userId} lesson={lesson} nextLesson={nextLesson ?? null}
        vocabularyDeckReady={vocabularyDeckReady} hasCharacterLabSet={hasCharacterLabSet}
        characterDrills={characterDrills} initialWord={initialWord}
        unitCheckpoint={unitCheckpoint} initialActivity={activity} />
    </div>
  );
}
