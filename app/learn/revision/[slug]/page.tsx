import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublishedCourseCatalog, getPublishedLessonAndNext } from "@/lib/published-course-reader";
import { requireRevisionAccess, revisionLibraryPath, revisionSeries, revisionTrackPath } from "@/lib/revision-library";
import { RevisionLibraryPage, RevisionLevelShelf } from "@/components/study/RevisionShelf";
import { RevisionBook } from "@/components/study/RevisionBook";
import { revisionSections } from "@/components/study/revision-content";
import { revisionBookHref, revisionReturnLink } from "@/lib/revision-navigation";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const series = revisionSeries.find(series => series.id === slug);
  if (series) return { title: `${series.title} · Lesson Revision` };
  const lesson = (await getPublishedLessonAndNext(slug))?.lesson;
  return { title: lesson ? `${lesson.title} · Revision` : "Lesson not found" };
}
export default async function LessonRevision({ params, searchParams }: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ returnTo?: string | string[] }>;
}) {
  const { slug } = await params;
  const series = revisionSeries.find(series => series.id === slug);
  if (series) {
    await requireRevisionAccess(`${revisionLibraryPath}/${series.id}`);
    const {tracks:courseTracks} = await getPublishedCourseCatalog();
    return (
      <RevisionLibraryPage
        backHref={revisionLibraryPath}
        backLabel="Lesson Revision"
        title={series.title}
        description={series.id === "comprehensive" ? "Open the Elementary Comprehensive I volume." : "Choose your HSK level."}
      >
        <RevisionLevelShelf key={series.id} tracks={series.tracks.map(track => courseTracks[track.id])} />
      </RevisionLibraryPage>
    );
  }

  const lesson = (await getPublishedLessonAndNext(slug))?.lesson;
  if (!lesson) notFound();
  const returnLink = revisionReturnLink(lesson.slug, (await searchParams).returnTo);
  await requireRevisionAccess(revisionBookHref(lesson.slug, returnLink?.href));
  const track = (await getPublishedCourseCatalog(lesson.trackId)).tracks[lesson.trackId ?? "elementary-1"];
  return <main className="min-h-screen bg-paper px-5 pb-12 pt-3 text-ink sm:px-8 sm:pt-5" style={{ backgroundImage: "linear-gradient(#faf7f2cc, #faf7f2ee), url('/images/mandario/word-bank-painting.webp')", backgroundSize: "cover" }}><div className="mx-auto max-w-6xl">
    <header>
      <Link href={returnLink?.href ?? revisionTrackPath(track.id)} className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-950 underline underline-offset-4">← {returnLink?.label ?? "Lesson notebooks"}</Link>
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
    <RevisionBook key={lesson.slug} lessonSlug={lesson.slug} title={lesson.title} label={`${track.title} · Lesson ${lesson.number}`} sections={revisionSections(lesson)} />
  </div></main>;
}
