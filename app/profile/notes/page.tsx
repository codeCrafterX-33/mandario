import Link from "next/link";
import { Suspense } from "react";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { redirect } from "next/navigation";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { StudyNotes } from "@/components/study/StudyNotes";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Study Notes", description: "Your personal Mandarin notebook for vocabulary, grammar, and lesson reflections." };
type NoteFilters = { lesson?: string; page?: string };

export default async function NotesPage({ searchParams }: { searchParams: Promise<NoteFilters> }) {
  const params = await searchParams;
  const userId = isClerkConfigured() ? await syncCurrentClerkUser() : null;
  const returnQuery = new URLSearchParams();
  if (params.lesson && /^[a-z0-9-]{1,96}$/.test(params.lesson)) returnQuery.set("lesson", params.lesson);
  if (isClerkConfigured() && !userId) redirect(`/sign-in?redirect_url=${encodeURIComponent(`/profile/notes?${returnQuery}`)}`);
  if (userId && !(await canAccessLearningLibrary(userId))) redirect("/profile");
  const enabled = Boolean(userId) && isDatabaseConfigured();

  return <main className="min-h-screen bg-paper px-5 py-12 text-ink sm:px-8" style={{ backgroundImage: "linear-gradient(#faf7f2cc, #faf7f2ee), url('/images/mandario/word-bank-painting.webp')", backgroundSize: "cover" }}>
    <div className="mx-auto max-w-4xl">
      <Link href="/profile" className="inline-flex min-h-11 items-center font-bold text-emerald-950 underline">← Your dashboard</Link>
      <h1 className="mt-6 text-4xl font-black tracking-tight sm:text-5xl">My Study Notes</h1>
      <p className="mt-4 text-zinc-600">Keep the words, patterns, and discoveries you want to return to. Your notebook is private to your account.</p>
      <Link href="/learn/revision" className="mt-3 inline-flex min-h-11 items-center font-bold text-emerald-950 underline">Browse lesson revision →</Link>
      {!enabled && <p role="status" className="mt-4">Sign in with your learning account to save and revisit your notes.</p>}
      <Suspense fallback={enabled ? <WebScreenSkeleton variant="list" className="mt-6" label="Opening notebook" /> : null}>
        <Notebook userId={userId} params={params} enabled={enabled} />
      </Suspense>
    </div>
  </main>;
}

async function Notebook({ userId, params, enabled }: { userId: string | null; params: NoteFilters; enabled: boolean }) {
  const [{ lessons, findLesson }, count] = await Promise.all([
    getPublishedCourseCatalog(),
    enabled && userId ? prismadb.personalStudyNote.count({ where: { userId } }) : 0,
  ]);
  const initialLesson = params.lesson && findLesson(params.lesson) ? params.lesson : "";
  const pages = Math.max(1, Math.ceil(count / 6));
  const page = Math.min(pages, Math.max(1, /^\d+$/.test(params.page ?? "") ? Number(params.page) : 1));
  const notes = enabled && userId ? await prismadb.personalStudyNote.findMany({
    where: { userId }, orderBy: [{ updatedAt: "desc" }, { id: "asc" }], skip: (page - 1) * 6, take: 6,
    select: { id: true, title: true, content: true, lessonSlug: true, revision: true },
  }) : [];
  return <StudyNotes key={`${userId}:${initialLesson}`} userId={userId} page={page} pageCount={pages}
    totalNotes={count} notes={notes} initialLesson={initialLesson} enabled={enabled}
    lessons={lessons.map(lesson => ({
      value: lesson.slug,
      label: `${lesson.trackId === "elementary-1" ? "Elementary I" : lesson.trackId?.toUpperCase().replace("-", " ")} · ${lesson.number}. ${lesson.title}`,
    }))} />;
}
