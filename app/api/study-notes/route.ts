import { NextResponse } from "next/server";
import { syncCurrentClerkUser } from "@/lib/clerk-user-sync";
import { canAccessLearningLibrary } from "@/lib/course-membership";
import { isClerkConfigured, isDatabaseConfigured } from "@/lib/env-flags";
import { prismadb } from "@/lib/prismadb";
import { assertSameOrigin, readBoundedJson, RequestValidationError } from "@/lib/request-safety";
import { getPublishedLessonsBySlug } from "@/lib/published-course-reader";
import { parsePersonalNote, noteRevision } from "@/lib/personal-study-note";

async function mutate(request: Request) {
  try {
    assertSameOrigin(request);
    if (!isClerkConfigured() || !isDatabaseConfigured()) return NextResponse.json({ error: "Account notes are currently unavailable." }, { status: 503 });
    const userId = await syncCurrentClerkUser();
    if (!userId) return NextResponse.json({ error: "Sign in to save notes." }, { status: 401 });
    if (!(await canAccessLearningLibrary(userId))) return NextResponse.json({ error: "Learning access required." }, { status: 403 });
    // Keep note data inside the envelope: older deployments reject it as an invalid
    // note rather than silently treating the current session as its intended owner.
    const input = await readBoundedJson(request);
    if (!input || typeof input !== "object" || !("accountId" in input) ||
        typeof input.accountId !== "string" || !input.accountId || !("note" in input)) {
      return NextResponse.json({ error: "Reload your notebook before trying again." }, { status: 428 });
    }
    if (input.accountId !== userId) {
      return NextResponse.json({ code: "ACCOUNT_CHANGED", error: "Your account changed. Switch back to the account you opened this notebook with." }, { status: 403 });
    }
    const body = input.note;
    const slug = body && typeof body === "object" && "lessonSlug" in body && typeof body.lessonSlug === "string" ? body.lessonSlug : "";
    const lessons = request.method !== "DELETE" && slug ? await getPublishedLessonsBySlug([slug]) : null;
    let note;
    let revision;
    try {
      if (request.method === "DELETE") {
        if (!body || typeof body !== "object" || !("id" in body) || typeof body.id !== "string" || body.id.length > 80) throw new Error("Invalid note.");
        note = { id: body.id };
      } else note = parsePersonalNote(body, value => !!lessons?.findLesson(value));
      if (request.method !== "POST") revision = noteRevision((body as Record<string, unknown>).revision);
    } catch (error) { return NextResponse.json({ code: "NOTE_INVALID", error: (error as Error).message }, { status: 400 }); }
    if (request.method === "POST") {
      const data = note as ReturnType<typeof parsePersonalNote>;
      // Client-generated IDs make retries safe, without overwriting an existing note.
      const result = await prismadb.personalStudyNote.upsert({ where: { id: data.id }, create: { ...data, userId }, update: {}, select: { userId: true, title: true, content: true, lessonSlug: true } });
      if (result.userId !== userId || result.title !== data.title || result.content !== data.content || result.lessonSlug !== data.lessonSlug) return NextResponse.json({ error: "This note was already saved with different text. Your draft is still here; reload to edit the saved version." }, { status: 409 });
    } else {
      const where = { id: note.id, userId, revision };
      const result = request.method === "DELETE"
        ? await prismadb.personalStudyNote.deleteMany({ where })
        : await prismadb.personalStudyNote.updateMany({ where, data: { ...(note as ReturnType<typeof parsePersonalNote>), revision: { increment: 1 } } });
      if (!result.count) return NextResponse.json({ error: "This note changed or was removed elsewhere. Your draft is still here; reload before editing again." }, { status: 409 });
    }
    return NextResponse.json({ saved: true });
  } catch (error) {
    if (error instanceof RequestValidationError) return NextResponse.json({ error: error.message }, { status: error.status });
    return NextResponse.json({ error: "Your note could not be saved. Your draft is still here; please try again." }, { status: 503 });
  }
}
export const POST = mutate;
export const PATCH = mutate;
export const DELETE = mutate;
