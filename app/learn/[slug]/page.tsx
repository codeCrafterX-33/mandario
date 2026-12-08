import { notFound } from 'next/navigation';
import {
  allCourseLessons,
  findChineseLesson,
  findNextChineseLesson,
} from '@/lib/chinese-course';
import { LessonStudio } from '@/components/learn/LessonStudio';
import '@/components/learn/learn.css';

export function generateStaticParams() {
  return allCourseLessons.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const lesson = findChineseLesson((await params).slug);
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
  const activity = (await searchParams)?.activity;
  const lesson = findChineseLesson((await params).slug);
  if (!lesson) notFound();
  const nextLesson = findNextChineseLesson(lesson.slug) ?? null;
  return (
    <div className="learn-page">
      <LessonStudio lesson={lesson} nextLesson={nextLesson} initialActivity={activity} />
    </div>
  );
}
