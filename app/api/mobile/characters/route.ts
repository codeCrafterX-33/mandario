import { characterLabCardExamples, characterLabHsk2CardExamples } from "@/lib/character-lab-card-examples";
import { characterLabCatalogueByLevel } from "@/lib/character-lab-corpus";
import { getPublishedCourseCatalog } from "@/lib/published-course-reader";
import { projectPublishedCharacterLab } from "@/lib/published-character-lab";
import { mobileErrorResponse, mobileJson } from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { catalogue, levelOrder: syllabusOrder } = projectPublishedCharacterLab([await getPublishedCourseCatalog()]);
    return mobileJson({
      catalogue,
      syllabusOrder,
      levelOrder: {
        1: characterLabCatalogueByLevel[1].map(entry => entry.id),
        2: characterLabCatalogueByLevel[2].map(entry => entry.id),
      },
      examples: { 1: characterLabCardExamples, 2: characterLabHsk2CardExamples },
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load character catalogue.");
  }
}
