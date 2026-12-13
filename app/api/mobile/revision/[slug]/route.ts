import { revisionMaterials } from "@/components/study/revision-materials";
import { getPublishedLessonAndNext } from "@/lib/published-course-reader";
import { requireMobileUserId, mobileErrorResponse, mobileJson } from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    await requireMobileUserId();
    const { slug } = await params;
    const publication = await getPublishedLessonAndNext(slug);
    const lesson = publication?.lesson;
    if (!lesson) {
      return mobileJson({ error: "Revision sheet not found." }, 404);
    }
    const { illustration, vocabulary, glossary, grammarIllustrations } = revisionMaterials(lesson);
    return mobileJson({
      lesson, illustration: illustration ?? null, grammarIllustrations,
      supplement: vocabulary.slice(lesson.words.length),
      glossary: glossary ? Object.fromEntries(glossary) : null,
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load revision sheet.");
  }
}
