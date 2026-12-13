import { placementStages } from "@/lib/course-practice";
import { placementThreshold } from "@/lib/placement";
import { requireMobileUserId, mobileErrorResponse, mobileJson } from "@/lib/mobile-api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await requireMobileUserId();
    return mobileJson({ stages: placementStages(), threshold: placementThreshold });
  } catch (error) {
    return mobileErrorResponse(error, "Could not load placement check.");
  }
}
