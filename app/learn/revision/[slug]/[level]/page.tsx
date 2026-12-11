import { notFound } from "next/navigation";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { RevisionLibraryPage, RevisionNotebookShelf } from "@/components/study/RevisionShelf";
import { requireRevisionAccess, revisionLibraryPath, revisionSeries, revisionTrackPath } from "@/lib/revision-library";

type Props = { params: Promise<{ slug: string; level: string }> };

export async function generateMetadata({ params }: Props) {
  const { slug, level } = await params;
  const track = revisionSeries.find(series => series.id === slug)?.tracks.find(track => track.id === level);
  return { title: track ? `${track.title} · Lesson Revision` : "Revision level not found" };
}

export default async function RevisionLevel({ params }: Props) {
  const { slug, level } = await params;
  const series = revisionSeries.find(series => series.id === slug);
  const track = series?.tracks.find(track => track.id === level);
  if (!series || !track) notFound();
  await requireRevisionAccess(revisionTrackPath(track.id));
  const publishedTrack = (await getPublishedCourseCatalog(track.id)).tracks[track.id];

  return (
    <RevisionLibraryPage
      backHref={`${revisionLibraryPath}/${series.id}`}
      backLabel={series.title}
      title={track.title}
      description="Choose a lesson notebook to open its revision book."
    >
      <RevisionNotebookShelf key={track.id} track={publishedTrack} />
    </RevisionLibraryPage>
  );
}
