import { assertSameOrigin } from "@/lib/request-safety";
import { NextResponse } from "next/server";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { prismadb } from "@/lib/prismadb";
import { recordVocabularyProgressAtomic } from "@/lib/vocabulary-progress";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";

export const runtime = "nodejs";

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

  const body = (await request.json().catch(() => null)) as {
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
