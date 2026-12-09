import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { findChineseLesson } from "@/lib/chinese-course";
import { isClerkConfigured } from "@/lib/env-flags";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { RevisionBook } from "@/components/study/RevisionBook";
import { revisionSections } from "@/components/study/revision-content";
import { courseTrackList } from "@/lib/chinese-course";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const lesson = findChineseLesson((await params).slug);
  return { title: lesson ? `${lesson.title} · Revision` : "Lesson not found" };
}
export default async function LessonRevision({ params }: { params: Promise<{ slug: string }> }) {
  const lesson = findChineseLesson((await params).slug);
  if (!lesson) notFound();
  const userId = isClerkConfigured() ? await syncCurrentClerkUser() : null;
  if (isClerkConfigured() && !userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(`/learn/revision/${lesson.slug}`)}`);
  if (userId && !(await canAccessLearningLibrary(userId))) redirect("/profile");
  return <main className="min-h-screen bg-paper px-5 py-12 text-ink sm:px-8" style={{ backgroundImage: "linear-gradient(#faf7f2cc, #faf7f2ee), url('/images/mandario/word-bank-painting.webp')", backgroundSize: "cover" }}><div className="mx-auto max-w-6xl">
    <Link href="/learn/revision" className="inline-flex min-h-11 items-center font-bold text-emerald-950 underline">← All revision books</Link>
    <p className="mt-5 text-sm font-bold uppercase tracking-widest text-emerald-900">Lesson {lesson.number} · Revision book</p>
    <h1 className="mt-3 text-4xl font-black sm:text-5xl">{lesson.title}</h1>
    <p lang="zh-Hans" className="mt-4 text-2xl text-emerald-950">{lesson.chinese}</p><p className="mt-2 text-zinc-600">{lesson.pinyin}</p>
    <nav aria-label="Lesson study tools" className="mt-5 flex flex-wrap gap-5 font-bold text-emerald-950"><Link className="min-h-11 underline" href={`/learn/${lesson.slug}`}>Practise this lesson →</Link><Link className="min-h-11 underline" href={`/profile/notes?lesson=${lesson.slug}`}>Write a study note →</Link></nav>
    <RevisionBook key={lesson.slug} lessonSlug={lesson.slug} title={lesson.title} label={`${courseTrackList.find(track => track.id === lesson.trackId)?.title ?? "Mandarin"} · Lesson ${lesson.number}`} sections={revisionSections(lesson)} />
  </div></main>;
}
