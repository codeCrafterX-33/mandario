import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { StudyNotes } from "@/components/study/StudyNotes";
import { revisionBookHref } from "@/lib/revision-navigation";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Study Notes", description: "Your personal Mandarin notebook for vocabulary, grammar, and lesson reflections." };
export default async function NotePage({ params }: { params: Promise<{ noteId: string }> }) {
  const { noteId } = await params;
  const userId = isClerkConfigured() ? await syncCurrentClerkUser() : null;
  if (isClerkConfigured() && !userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(`/profile/notes/${noteId}`)}`);
  if (userId && !(await canAccessLearningLibrary(userId))) redirect("/profile");
  if (!userId || !isDatabaseConfigured()) notFound();
  const note = await prismadb.personalStudyNote.findFirst({ where: { id: noteId, userId }, select: { id: true, title: true, content: true, lessonSlug: true, revision: true } });
  if (!note) notFound();
  const {lessons:allCourseLessons} = await getPublishedCourseCatalog();

  return <main className="min-h-screen bg-paper px-5 py-12 text-ink sm:px-8" style={{ backgroundImage: "linear-gradient(#faf7f2cc, #faf7f2ee), url('/images/mandario/word-bank-painting.webp')", backgroundSize: "cover" }}>
    <div className="mx-auto max-w-6xl">
      <Link href="/profile/notes" className="inline-flex min-h-11 items-center font-bold text-emerald-950 underline">← All study notes</Link>
      <header className="mt-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h1 className="min-w-0 break-words text-4xl font-black tracking-tight sm:text-5xl">{note.title}</h1>
        {note.lessonSlug && <Link href={revisionBookHref(note.lessonSlug, `/profile/notes/${note.id}`)} className="inline-flex min-h-11 items-center font-bold text-emerald-900 underline">Open lesson revision →</Link>}
      </header>
      <StudyNotes key={`${userId}:${note.id}`} userId={userId} detail page={1} pageCount={1} totalNotes={1} notes={[note]} initialLesson={note.lessonSlug ?? ""} enabled lessons={allCourseLessons.map(lesson => ({ value: lesson.slug, label: `${lesson.trackId === "elementary-1" ? "Elementary I" : lesson.trackId?.toUpperCase().replace("-", " ")} · ${lesson.number}. ${lesson.title}` }))} />

    </div>
  </main>;
}
