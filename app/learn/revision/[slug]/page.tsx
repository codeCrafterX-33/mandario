import Link from "next/link";
import { Suspense } from "react";
import { WebScreenSkeleton } from "@/components/ui/WebScreenSkeleton";
import { RevisionBookLayout } from "@/components/study/RevisionBookLayout";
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
    return (
      <RevisionLibraryPage
        backHref={revisionLibraryPath}
        backLabel="Lesson Revision"
        title={series.title}
        description={series.id === "comprehensive" ? "Open the Elementary Comprehensive I volume." : "Choose your HSK level."}
      >
        <Suspense key={series.id} fallback={<WebScreenSkeleton variant="shelf" label="Loading revision volumes…" />}>
          <PublishedVolumes series={series} />
        </Suspense>
      </RevisionLibraryPage>
    );
  }

  const lesson = (await getPublishedLessonAndNext(slug))?.lesson;
  if (!lesson) notFound();
  const returnLink = revisionReturnLink(lesson.slug, (await searchParams).returnTo);
  await requireRevisionAccess(revisionBookHref(lesson.slug, returnLink?.href));
  const track = (await getPublishedCourseCatalog(lesson.trackId)).tracks[lesson.trackId ?? "elementary-1"];
  const links = {
    back: returnLink?.href ?? revisionTrackPath(track.id),
    practice: `/learn/${lesson.slug}`,
    notes: `/profile/notes?lesson=${lesson.slug}`,
  };
  return <RevisionBookLayout lesson={lesson} backLabel={returnLink?.label ?? "Lesson notebooks"}
    link={(action, className, text) => <Link href={links[action]} className={className}>{text}</Link>}>
    <RevisionBook key={lesson.slug} lessonSlug={lesson.slug} title={lesson.title} label={`${track.title} · Lesson ${lesson.number}`} sections={revisionSections(lesson)} />
  </RevisionBookLayout>;
}

async function PublishedVolumes({ series }: { series: (typeof revisionSeries)[number] }) {
  const { tracks } = await getPublishedCourseCatalog();
  return <RevisionLevelShelf tracks={series.tracks.map(track => tracks[track.id])} />;
}
