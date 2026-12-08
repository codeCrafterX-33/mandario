import Link from "next/link";
import { redirect } from "next/navigation";
import { allCourseLessons, courseTrackList } from "@/lib/chinese-course";
import { isClerkConfigured } from "@/lib/env-flags";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { StudyBook } from "@/components/study/StudyBook";
export const metadata = { title: "Lesson Revision", description: "Revisit Mandarin lesson goals, vocabulary, grammar, and useful phrases." };
export default async function RevisionLibrary() {
  const userId = isClerkConfigured() ? await syncCurrentClerkUser() : null;
  if (isClerkConfigured() && !userId) redirect("/sign-in?redirect_url=%2Flearn%2Frevision");
  if (userId && !(await canAccessLearningLibrary(userId))) redirect("/profile");
  return <main className="min-h-screen bg-paper px-5 py-12 text-ink sm:px-8"><div className="mx-auto max-w-5xl">
    <Link href="/learn" className="inline-flex min-h-11 items-center font-bold text-emerald-950 underline">← Course library</Link>
    <h1 className="mt-6 text-4xl font-black sm:text-5xl">Lesson Revision</h1>
    <p className="mt-4 max-w-2xl text-zinc-600">Open a lesson’s revision book to revisit its key words, patterns, and everyday phrases.</p>
    <Link href="/profile/notes" className="mt-3 inline-flex min-h-11 items-center font-bold text-emerald-950 underline">My Study Notes →</Link>
    {courseTrackList.map(track => <StudyBook key={track.id}><section><h2 className="text-2xl font-bold">{track.title}</h2><ul className="mt-5 grid gap-2 sm:grid-cols-2">{allCourseLessons.filter(lesson => lesson.trackId === track.id).map(lesson => <li key={lesson.slug}><Link href={`/learn/revision/${lesson.slug}`} className="block rounded-lg px-3 py-3 hover:bg-emerald-50 focus-visible:outline focus-visible:outline-2"><span className="text-sm text-zinc-500">Lesson {lesson.number}</span><span className="mt-1 block font-bold">{lesson.title}</span><span lang="zh-Hans" className="text-emerald-900">{lesson.chinese}</span></Link></li>)}</ul></section></StudyBook>)}
  </div></main>;
}
