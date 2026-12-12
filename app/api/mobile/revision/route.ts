import { mobileErrorResponse, mobileJson } from "@/lib/mobile-api";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { revisionSeries } from "@/lib/revision-library";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalog = await getPublishedCourseCatalog();
    return mobileJson({
      series: revisionSeries.map((s) => ({
        id: s.id,
        title: s.title,
        chineseTitle: s.chineseTitle,
        description: s.description,
        tracks: s.tracks.map(({ id }) => catalog.tracks[id]).map((track) => ({
          id: track.id,
          title: track.title,
          chineseTitle: track.chineseTitle,
          subtitle: track.subtitle,
          lessons: track.lessons.map((lesson) => ({
            slug: lesson.slug,
            number: lesson.number,
            unitNumber: lesson.unitNumber,
            title: lesson.title,
            chinese: lesson.chinese,
            pinyin: lesson.pinyin,
            wordCount: lesson.words.length,
          })),
        })),
      })),
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load revision library.");
  }
}
