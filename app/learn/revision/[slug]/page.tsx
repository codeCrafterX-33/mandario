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
  return <main className="min-h-screen bg-paper px-5 pb-12 pt-3 text-ink sm:px-8 sm:pt-5" style={{ backgroundImage: "linear-gradient(#faf7f2cc, #faf7f2ee), url('/images/mandario/word-bank-painting.webp')", backgroundSize: "cover" }}><div className="mx-auto max-w-6xl">
    <header>
      <Link href="/learn/revision" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-950 underline underline-offset-4">← All revision books</Link>
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{lesson.title}</h1>
          <p className="mt-1 text-sm leading-relaxed text-zinc-600">
            Lesson {lesson.number} <span aria-hidden="true">·</span>{" "}
            <span lang="zh-Hans" className="font-semibold text-emerald-950">{lesson.chinese}</span>{" "}
            <span aria-hidden="true">·</span> {lesson.pinyin}
          </p>
        </div>
        <nav aria-label="Lesson study tools" className="flex flex-wrap gap-2 text-sm font-semibold text-emerald-950">
          <Link className="inline-flex min-h-11 items-center rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-3 hover:bg-white" href={`/learn/${lesson.slug}`}>Practise</Link>
          <Link className="inline-flex min-h-11 items-center rounded-lg border border-[#cdbfa9] bg-[#fffaf0] px-3 hover:bg-white" href={`/profile/notes?lesson=${lesson.slug}`}>Write a study note</Link>
        </nav>
      </div>
    </header>
    <RevisionBook key={lesson.slug} lessonSlug={lesson.slug} title={lesson.title} label={`${courseTrackList.find(track => track.id === lesson.trackId)?.title ?? "Mandarin"} · Lesson ${lesson.number}`} sections={revisionSections(lesson)} />
  </div></main>;
}
