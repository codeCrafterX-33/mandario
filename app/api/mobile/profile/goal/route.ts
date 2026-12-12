import { parseLearningGoal } from "@/lib/learning-goal";
import {
  mobileErrorResponse,
  mobileJson,
  requireMobileUserId,
} from "@/lib/mobile-api";
import { prismadb } from "@/lib/prismadb";
import {
  assertSameOrigin,
  readBoundedJson,
  RequestValidationError,
} from "@/lib/request-safety";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PUT(request: Request) {
  try {
    assertSameOrigin(request);
    const userId = await requireMobileUserId();
    const body = (await readBoundedJson(request)) as {
      trackId?: unknown;
      targetDate?: unknown;
    } | null;

    if (!body || typeof body !== "object") {
      throw new RequestValidationError("Invalid goal payload.", 400);
    }

    let goal;
    try {
      goal = parseLearningGoal(
        typeof body.trackId === "string" ? body.trackId : null,
        body.targetDate ?? "",
      );
    } catch (error) {
      throw new RequestValidationError(
        error instanceof Error ? error.message : "Check your goal.",
        400,
      );
    }

    await prismadb.learningGoal.upsert({
      where: { userId },
      create: { userId, ...goal },
      update: goal,
    });

    return mobileJson({
      saved: true,
      learningGoal: {
        trackId: goal.trackId,
        targetDate: goal.targetDate
          ? goal.targetDate.toISOString().slice(0, 10)
          : null,
      },
    });
  } catch (error) {
    return mobileErrorResponse(error, "Your goal could not be saved.");
  }
}
