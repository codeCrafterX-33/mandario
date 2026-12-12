import { characterLabCardExamples, characterLabHsk2CardExamples } from "@/lib/character-lab-card-examples";
import { characterLabCatalogue, characterLabCatalogueByLevel } from "@/lib/character-lab-corpus";
import { mobileErrorResponse, mobileJson } from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const levelOrder = {
  1: characterLabCatalogueByLevel[1].map((c) => c.id),
  2: characterLabCatalogueByLevel[2].map((c) => c.id),
};

export async function GET() {
  try {
    return mobileJson({
      catalogue: characterLabCatalogue,
      levelOrder,
      examples: { 1: characterLabCardExamples, 2: characterLabHsk2CardExamples },
    });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load character catalogue.");
  }
}
