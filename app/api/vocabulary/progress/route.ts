import { assertSameOrigin, readBoundedJson, RequestValidationError } from "@/lib/request-safety";
import { NextResponse } from "next/server";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";
import { recordVocabularyProgressAtomic } from "@/lib/vocabulary-progress";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";

export const runtime = "nodejs";

// Explicit recovery after an ambiguous POST response; never repeat a counter write.
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  if (!isClerkConfigured() || !isDatabaseConfigured()) {
    return NextResponse.json({ error: "Account access is unavailable." }, { status: 503, headers });
  }
  const vocabularyId = new URL(request.url).searchParams.get("vocabularyId");
  if (!vocabularyId || vocabularyId.length > 200) {
    return NextResponse.json({ error: "Invalid vocabulary item." }, { status: 400, headers });
  }
  try {
    const userId = await syncCurrentClerkUser();
    if (!userId) return NextResponse.json({ error: "Unauthorized." }, { status: 401, headers });
    if (!(await canAccessLearningLibrary(userId))) {
      return NextResponse.json({ error: "Learning access is required." }, { status: 403, headers });
    }
    const progress = await prismadb.vocabularyProgress.findUnique({
      where: { userId_vocabularyId: { userId, vocabularyId } },
      select: { masteryLevel: true, nextReviewAt: true },
    });
    return NextResponse.json({
      masteryLevel: progress?.masteryLevel ?? null,
      nextReviewAt: progress?.nextReviewAt ?? null,
    }, { headers });
  } catch {
    return NextResponse.json({ error: "Your saved progress could not be checked. Please try again." }, { status: 503, headers });
  }
}

export async function POST(request: Request) {
  try { assertSameOrigin(request); } catch {
    return Response.json({ error: "Cross-site requests are not allowed." }, { status: 403 });
  }
  if (!isClerkConfigured() || !isDatabaseConfigured()) {
    return NextResponse.json({ error: "Account access is unavailable." }, { status: 503 });
  }
  const userId = await syncCurrentClerkUser();
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!(await canAccessLearningLibrary(userId))) {
    return NextResponse.json({ error: "Learning access is required." }, { status: 403 });
  }

  let payload: unknown;
  try { payload = await readBoundedJson(request); } catch (error) {
    if (error instanceof RequestValidationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Your progress could not be saved. Please try again." }, { status: 503 });
  }
  const body = payload as {
    vocabularyId?: unknown;
    correct?: unknown;
  } | null;

  if (
    !body ||
    typeof body.vocabularyId !== "string" ||
    typeof body.correct !== "boolean"
  ) {
    return NextResponse.json({ error: "Invalid payload." }, { status: 400 });
  }

  const vocabularyExists = await prismadb.vocabularyItem.findUnique({
    where: { id: body.vocabularyId },
    select: { id: true },
  });

  if (!vocabularyExists) {
    return NextResponse.json({ error: "Vocabulary item not found." }, { status: 404 });
  }

  const progress = await recordVocabularyProgressAtomic(prismadb, {
    userId,
    vocabularyId: body.vocabularyId,
    correct: body.correct,
  });

  return NextResponse.json({ progress });
}
