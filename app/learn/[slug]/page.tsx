import { notFound } from 'next/navigation';
import { chineseLessons, findChineseLesson } from '@/lib/chinese-course';
import { LessonStudio } from '@/components/learn/LessonStudio';
import '@/components/learn/learn.css';
export function generateStaticParams() { return chineseLessons.map(({slug})=>({slug})); }
export async function generateMetadata({params}:{params:Promise<{slug:string}>}) {const lesson=findChineseLesson((await params).slug);return {title:lesson ? `${lesson.title} · Learn Chinese · Mandario` : 'Lesson not found'};}
export default async function LessonPage({params}:{params:Promise<{slug:string}>}) {const lesson=findChineseLesson((await params).slug);if(!lesson)notFound();return <LessonStudio lesson={lesson} />;}
